namespace Portfolio.Api.Modules.Portfolio.Domain;

public sealed class Education
{
    public Guid Id { get; set; }
    public required string Institution { get; set; }
    public required string Degree { get; set; }
    public string? Score { get; set; }
    public DateOnly? StartDate { get; set; }
    public DateOnly? EndDate { get; set; }
}
