namespace Portfolio.Api.Modules.Portfolio.Domain;

public sealed class Technology
{
    public Guid Id { get; set; }
    public required string Name { get; set; }
    public required string Slug { get; set; }
    public required string Category { get; set; }
    public string? IconKey { get; set; }

    public ICollection<ProjectTechnology> ProjectTechnologies { get; set; } = new List<ProjectTechnology>();
}
