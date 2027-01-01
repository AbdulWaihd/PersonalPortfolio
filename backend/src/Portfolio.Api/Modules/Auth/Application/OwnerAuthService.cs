using System.Net.Mail;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Portfolio.Api.Common.Persistence;
using Portfolio.Api.Modules.Auth.Domain;

namespace Portfolio.Api.Modules.Auth.Application;

public sealed class OwnerAuthService(
    PortfolioDbContext dbContext,
    IPasswordHasher<AdminUser> passwordHasher,
    ILogger<OwnerAuthService> logger)
{
    public async Task BootstrapAsync(string? email, string? password, CancellationToken cancellationToken)
    {
        if (string.IsNullOrEmpty(email) && string.IsNullOrEmpty(password)) return;

        // Serialize bootstrap across API instances, including starts with different email values.
        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        await dbContext.Database.ExecuteSqlRawAsync("LOCK TABLE admin_users IN SHARE ROW EXCLUSIVE MODE", cancellationToken);
        if (await dbContext.AdminUsers.AnyAsync(cancellationToken)) return;

        email = email?.Trim().ToLowerInvariant();
        if (email is not { Length: <= 254 } || !MailAddress.TryCreate(email, out var address) ||
            address.Address != email || password is not { Length: >= 15 and <= 1024 } ||
            string.IsNullOrWhiteSpace(password) || password == "change_me_strong_local_only")
        {
            logger.LogWarning("Owner bootstrap requires ADMIN_EMAIL and a strong ADMIN_BOOTSTRAP_PASSWORD (15–1024 characters).");
            return;
        }

        var owner = new AdminUser { Email = email };
        owner.PasswordHash = passwordHasher.HashPassword(owner, password);
        dbContext.AdminUsers.Add(owner);
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        logger.LogInformation("Owner account bootstrapped.");
    }

    public async Task<AdminUser?> VerifyLoginAsync(string? email, string? password, CancellationToken cancellationToken)
    {
        if (email is not { Length: > 0 and <= 254 } || password is not { Length: > 0 and <= 1024 }) return null;

        var owners = await dbContext.AdminUsers.OrderBy(user => user.Id).Take(2).ToListAsync(cancellationToken);
        if (owners.Count != 1) return null;

        var owner = owners[0];
        // Verify the password for any email so a wrong email follows the same credential check.
        var verification = passwordHasher.VerifyHashedPassword(owner, owner.PasswordHash, password);
        if (verification == PasswordVerificationResult.Failed ||
            !string.Equals(email.Trim(), owner.Email, StringComparison.OrdinalIgnoreCase)) return null;

        if (verification == PasswordVerificationResult.SuccessRehashNeeded)
        {
            owner.PasswordHash = passwordHasher.HashPassword(owner, password);
        }

        owner.LastLoginAt = DateTimeOffset.UtcNow;
        await dbContext.SaveChangesAsync(cancellationToken);
        return owner;
    }
}
