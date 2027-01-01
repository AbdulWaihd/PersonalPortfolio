using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Portfolio.Api.Common.Persistence;
using Portfolio.Api.Modules.Auth.Application;
using Portfolio.Api.Modules.Auth.Domain;
using Portfolio.Api.Modules.Contact.Application;
using Portfolio.Api.Modules.Portfolio.Application;
using Portfolio.Api.Modules.Settings.Application;

namespace Portfolio.UnitTests;

// EF's in-process fake lets us observe service outputs. Only PostgreSQL tests prove SQL behavior.
public abstract class ServiceTests : IDisposable
{
    protected PortfolioDbContext Db { get; } = new(new DbContextOptionsBuilder<PortfolioDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);

    public void Dispose() => Db.Dispose();
}

public sealed class ContactTests : ServiceTests
{
    private static readonly SubmitContactRequest Valid = new("Test Sender", "test@example.invalid", "Hello world!");

    private sealed class SettingsStub(bool? enabled) : ISettingsQueries
    {
        public Task<PublicSettingsDto?> GetPublicSettingsAsync(CancellationToken token)
        {
            token.ThrowIfCancellationRequested();
            return Task.FromResult(enabled.HasValue ? new PublicSettingsDto(enabled.Value, false, true, null) : null);
        }
    }

    private Task<ContactSubmissionOutcome> Submit(SubmitContactRequest request, bool? enabled = true,
        CancellationToken token = default) =>
        new ContactService(Db, new SettingsStub(enabled), new NotificationChannel("log"), NullLogger<ContactService>.Instance)
            .SubmitInquiryAsync(request, Guid.NewGuid(), token);

    [Theory]
    [InlineData(2, 5, 10)]
    [InlineData(120, 254, 4000)]
    public async Task Inclusive_limits_apply_after_trimming(int nameLength, int emailLength, int messageLength)
    {
        var name = new string('a', nameLength);
        var email = Email(emailLength);
        var message = new string('x', messageLength);

        var result = await Submit(new($" {name} ", $" {email} ", $"\t{message}\n"));

        var created = Assert.IsType<ContactSubmissionOutcome.Created>(result);
        var row = Assert.Single(Db.ContactInquiries);
        Assert.Equal((name, email, message), (row.SenderName, row.SenderEmail, row.Message));
        Assert.Equal(row.Id, created.Inquiry.Id);
        Assert.Equal("new", created.Inquiry.Status);
    }

    private static string Email(int length) => length == 5 ? "a@b.c" :
        $"{new string('a', 64)}@{new string('b', 63)}.{new string('c', 63)}.{new string('d', length - 193)}";

    [Theory]
    [InlineData("name", 1)]
    [InlineData("name", 121)]
    [InlineData("email", 4)]
    [InlineData("email", 255)]
    [InlineData("message", 9)]
    [InlineData("message", 4001)]
    public async Task Outside_limits_reports_only_the_invalid_field(string field, int length)
    {
        var request = field switch
        {
            "name" => Valid with { Name = new string('n', length) },
            "email" => Valid with { Email = length == 4 ? "a@bc" : Email(length) },
            _ => Valid with { Message = new string('m', length) }
        };

        var invalid = Assert.IsType<ContactSubmissionOutcome.ValidationFailed>(await Submit(request));

        Assert.Equal(field, Assert.Single(invalid.Errors).Key);
        Assert.Empty(Db.ContactInquiries);
        Assert.Empty(Db.OutboxEvents);
    }

    [Theory]
    [InlineData("Display <x@example.invalid>")]
    [InlineData("x@localhost")]
    [InlineData("x@test..invalid")]
    [InlineData("x@test.invalid.")]
    [InlineData("a b@test.invalid")]
    [InlineData("a\0b@test.invalid")]
    public async Task Rejects_ambiguous_addresses(string email)
    {
        var result = await Submit(Valid with { Email = email });
        Assert.Contains("email", Assert.IsType<ContactSubmissionOutcome.ValidationFailed>(result).Errors);
    }

    [Fact]
    public async Task Reports_all_missing_or_unsafe_fields_together()
    {
        var result = await Submit(new("Line\nbreak", null, "Hidden\0character"));
        var invalid = Assert.IsType<ContactSubmissionOutcome.ValidationFailed>(result);
        Assert.Equal(["email", "message", "name"], invalid.Errors.Keys.Order());
    }

    [Fact]
    public async Task Preserves_message_formatting_and_email_case()
    {
        const string message = "Hello,\r\n\tsecond line.";
        await Submit(Valid with { Email = "Case@Example.invalid", Message = message });
        var row = Assert.Single(Db.ContactInquiries);
        Assert.Equal(message, row.Message);
        Assert.Equal("Case@Example.invalid", row.SenderEmail);
    }

    [Theory]
    [InlineData(false, typeof(ContactSubmissionOutcome.FormDisabled))]
    [InlineData(null, typeof(ContactSubmissionOutcome.SettingsUnavailable))]
    public async Task Fails_closed_before_validation_when_form_is_not_available(bool? enabled, Type expected)
    {
        var result = await Submit(new(null, null, null), enabled);
        Assert.IsType(expected, result);
        Assert.Empty(Db.ContactInquiries);
        Assert.Empty(Db.OutboxEvents);
    }

    [Fact]
    public async Task Cancellation_reaches_settings_and_prevents_writes()
    {
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => Submit(Valid, token: new CancellationToken(true)));
        Assert.Empty(Db.OutboxEvents);
    }
}

public sealed class ResumeTests : ServiceTests
{
    private Task<ResumeDownloadOutcome> Record(string? version, string? source) =>
        new PortfolioCommandService(Db, NullLogger<PortfolioCommandService>.Instance)
            .RecordResumeDownloadAsync(new(version, source), default);

    [Theory]
    [InlineData(null, null, "v1", null)]
    [InlineData(" ", "  ", "v1", null)]
    [InlineData(" v2.0_rc-1 ", " site: /home ", "v2.0_rc-1", "site: /home")]
    public async Task Normalizes_optional_metadata(string? version, string? source, string expectedVersion, string? expectedSource)
    {
        var result = Assert.IsType<ResumeDownloadOutcome.Created>(await Record(version, source));
        Assert.Equal((expectedVersion, expectedSource), (result.Download.ResumeVersion, result.Download.Source));
    }

    [Fact]
    public async Task Accepts_exact_limits_and_rejects_one_character_over()
    {
        var version = new string('a', 32);
        var source = new string('b', 64);
        Assert.IsType<ResumeDownloadOutcome.Created>(await Record(version, source));
        var invalid = Assert.IsType<ResumeDownloadOutcome.ValidationFailed>(await Record(version + "c", source + "c"));
        Assert.Equal(["resumeVersion", "source"], invalid.Errors.Keys.Order());
        Assert.Single(Db.ResumeDownloads);
    }

    [Theory]
    [InlineData("../resume", "home", "resumeVersion")]
    [InlineData("v1", "<script>", "source")]
    [InlineData("v1", "a\nb", "source")]
    public async Task Rejects_unsafe_metadata(string version, string source, string field)
    {
        var result = Assert.IsType<ResumeDownloadOutcome.ValidationFailed>(await Record(version, source));
        Assert.Equal(field, Assert.Single(result.Errors).Key);
        Assert.Empty(Db.ResumeDownloads);
    }
}

public sealed class OwnerTests : ServiceTests
{
    private const string Email = "owner@example.invalid";
    private readonly string password = Guid.NewGuid().ToString("N");
    private readonly PasswordHasher<AdminUser> hasher = new();

    private void AddOwner(string email)
    {
        var owner = new AdminUser { Email = email };
        owner.PasswordHash = hasher.HashPassword(owner, password);
        Db.AdminUsers.Add(owner);
        Db.SaveChanges();
    }

    private Task<AdminUser?> Login(string? email, string? secret) =>
        new OwnerAuthService(Db, hasher, NullLogger<OwnerAuthService>.Instance).VerifyLoginAsync(email, secret, default);

    [Fact]
    public async Task Normalizes_email_but_password_must_match_exactly()
    {
        AddOwner(Email);
        Assert.Null(await Login(Email, password + " "));
        Assert.Null(await Login("other@example.invalid", password));
        Assert.Null(Db.AdminUsers.Single().LastLoginAt);
        var owner = await Login($" {Email.ToUpperInvariant()} ", password);
        Assert.NotNull(owner?.LastLoginAt);
    }

    [Fact]
    public async Task No_owner_or_multiple_owners_fail_closed()
    {
        Assert.Null(await Login(Email, password));
        AddOwner(Email);
        AddOwner("second@example.invalid");
        Assert.Null(await Login(Email, password));
        Assert.All(Db.AdminUsers, user => Assert.Null(user.LastLoginAt));
    }

    [Theory]
    [InlineData(0, 16)]
    [InlineData(255, 16)]
    [InlineData(10, 0)]
    [InlineData(10, 1025)]
    public async Task Rejects_missing_or_oversized_credentials_before_query(int emailLength, int passwordLength)
    {
        var service = new OwnerAuthService(Db, hasher, NullLogger<OwnerAuthService>.Instance);
        // A query would observe cancellation. Malformed input should return before any I/O.
        var owner = await service.VerifyLoginAsync(new string('e', emailLength), new string('x', passwordLength),
            new CancellationToken(true));
        Assert.Null(owner);
    }
}
