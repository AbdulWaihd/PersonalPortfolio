namespace Portfolio.Api.Modules.Portfolio.Domain;

public sealed class Project
{
    public Guid Id { get; set; }
    public required string Slug { get; set; }
    public required string Title { get; set; }
    public required string Category { get; set; }
    public required string Summary { get; set; }
    public required string ProblemStatement { get; set; }
    public required string ArchitectureNotes { get; set; }
    public required string Tradeoffs { get; set; }
    public string? GithubUrl { get; set; }
    public string? LiveUrl { get; set; }
    public bool IsFeatured { get; set; }
    public bool IsPublished { get; set; }
    public int DisplayOrder { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }

    public ICollection<ProjectTechnology> ProjectTechnologies { get; set; } = new List<ProjectTechnology>();
}
