namespace Portfolio.Api.Modules.Portfolio.Domain;

public sealed class Experience
{
    public Guid Id { get; set; }
    public required string Company { get; set; }
    public required string Role { get; set; }
    public required string Summary { get; set; }
    public DateOnly? StartDate { get; set; }
    public DateOnly? EndDate { get; set; }
    public int DisplayOrder { get; set; }
}
