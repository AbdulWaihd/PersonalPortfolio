namespace Portfolio.Api.Modules.Portfolio.Domain;

public sealed class Certification
{
    public Guid Id { get; set; }
    public required string Title { get; set; }
    public required string Issuer { get; set; }
    public string? CredentialUrl { get; set; }
    public DateOnly? IssuedAt { get; set; }
}
