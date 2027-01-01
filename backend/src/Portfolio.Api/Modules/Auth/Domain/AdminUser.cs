namespace Portfolio.Api.Modules.Auth.Domain;

public sealed class AdminUser
{
    public Guid Id { get; set; }
    public required string Email { get; init; }
    public string PasswordHash { get; set; } = null!;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? LastLoginAt { get; set; }
}
