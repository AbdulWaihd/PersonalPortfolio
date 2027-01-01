using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Portfolio.Api.Modules.Portfolio.Domain;

namespace Portfolio.Api.Modules.Portfolio.Infrastructure;

public sealed class ProjectConfiguration : IEntityTypeConfiguration<Project>
{
    public void Configure(EntityTypeBuilder<Project> builder)
    {
        builder.ToTable("projects");
        builder.HasKey(p => p.Id);

        builder.Property(p => p.Id).HasColumnName("id");
        builder.Property(p => p.Slug).HasColumnName("slug").IsRequired();
        builder.Property(p => p.Title).HasColumnName("title").IsRequired();
        builder.Property(p => p.Category).HasColumnName("category").IsRequired();
        builder.Property(p => p.Summary).HasColumnName("summary").IsRequired();
        builder.Property(p => p.ProblemStatement).HasColumnName("problem_statement").IsRequired();
        builder.Property(p => p.ArchitectureNotes).HasColumnName("architecture_notes").IsRequired();
        builder.Property(p => p.Tradeoffs).HasColumnName("tradeoffs").IsRequired();
        builder.Property(p => p.GithubUrl).HasColumnName("github_url");
        builder.Property(p => p.LiveUrl).HasColumnName("live_url");
        builder.Property(p => p.IsFeatured).HasColumnName("is_featured");
        builder.Property(p => p.IsPublished).HasColumnName("is_published");
        builder.Property(p => p.DisplayOrder).HasColumnName("display_order");
        builder.Property(p => p.CreatedAt).HasColumnName("created_at");
        builder.Property(p => p.UpdatedAt).HasColumnName("updated_at");

        builder.HasIndex(p => p.Slug).IsUnique();
        builder.HasIndex(p => new { p.IsPublished, p.IsFeatured, p.DisplayOrder })
            .HasDatabaseName("idx_projects_public_order");
    }
}

public sealed class TechnologyConfiguration : IEntityTypeConfiguration<Technology>
{
    public void Configure(EntityTypeBuilder<Technology> builder)
    {
        builder.ToTable("technologies");
        builder.HasKey(t => t.Id);

        builder.Property(t => t.Id).HasColumnName("id");
        builder.Property(t => t.Name).HasColumnName("name").IsRequired();
        builder.Property(t => t.Slug).HasColumnName("slug").IsRequired();
        builder.Property(t => t.Category).HasColumnName("category").IsRequired();
        builder.Property(t => t.IconKey).HasColumnName("icon_key");

        builder.HasIndex(t => t.Name).IsUnique();
        builder.HasIndex(t => t.Slug).IsUnique();
    }
}

public sealed class ProjectTechnologyConfiguration : IEntityTypeConfiguration<ProjectTechnology>
{
    public void Configure(EntityTypeBuilder<ProjectTechnology> builder)
    {
        builder.ToTable("project_technologies");
        builder.HasKey(pt => new { pt.ProjectId, pt.TechnologyId });

        builder.Property(pt => pt.ProjectId).HasColumnName("project_id");
        builder.Property(pt => pt.TechnologyId).HasColumnName("technology_id");

        builder.HasOne(pt => pt.Project)
            .WithMany(p => p.ProjectTechnologies)
            .HasForeignKey(pt => pt.ProjectId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(pt => pt.Technology)
            .WithMany(t => t.ProjectTechnologies)
            .HasForeignKey(pt => pt.TechnologyId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(pt => pt.TechnologyId)
            .HasDatabaseName("idx_project_technologies_tech_id");
    }
}

public sealed class ExperienceConfiguration : IEntityTypeConfiguration<Experience>
{
    public void Configure(EntityTypeBuilder<Experience> builder)
    {
        builder.ToTable("experience");
        builder.HasKey(e => e.Id);

        builder.Property(e => e.Id).HasColumnName("id");
        builder.Property(e => e.Company).HasColumnName("company").IsRequired();
        builder.Property(e => e.Role).HasColumnName("role").IsRequired();
        builder.Property(e => e.Summary).HasColumnName("summary").IsRequired();
        builder.Property(e => e.StartDate).HasColumnName("start_date").HasColumnType("date");
        builder.Property(e => e.EndDate).HasColumnName("end_date").HasColumnType("date");
        builder.Property(e => e.DisplayOrder).HasColumnName("display_order");

        builder.HasIndex(e => e.Company).IsUnique();
    }
}

public sealed class EducationConfiguration : IEntityTypeConfiguration<Education>
{
    public void Configure(EntityTypeBuilder<Education> builder)
    {
        builder.ToTable("education");
        builder.HasKey(e => e.Id);

        builder.Property(e => e.Id).HasColumnName("id");
        builder.Property(e => e.Institution).HasColumnName("institution").IsRequired();
        builder.Property(e => e.Degree).HasColumnName("degree").IsRequired();
        builder.Property(e => e.Score).HasColumnName("score");
        builder.Property(e => e.StartDate).HasColumnName("start_date").HasColumnType("date");
        builder.Property(e => e.EndDate).HasColumnName("end_date").HasColumnType("date");

        builder.HasIndex(e => e.Institution).IsUnique();
    }
}

public sealed class CertificationConfiguration : IEntityTypeConfiguration<Certification>
{
    public void Configure(EntityTypeBuilder<Certification> builder)
    {
        builder.ToTable("certifications");
        builder.HasKey(c => c.Id);

        builder.Property(c => c.Id).HasColumnName("id");
        builder.Property(c => c.Title).HasColumnName("title").IsRequired();
        builder.Property(c => c.Issuer).HasColumnName("issuer").IsRequired();
        builder.Property(c => c.CredentialUrl).HasColumnName("credential_url");
        builder.Property(c => c.IssuedAt).HasColumnName("issued_at").HasColumnType("date");

        builder.HasIndex(c => new { c.Title, c.Issuer }).IsUnique();
    }
}

public sealed class ResumeDownloadConfiguration : IEntityTypeConfiguration<ResumeDownload>
{
    public void Configure(EntityTypeBuilder<ResumeDownload> builder)
    {
        builder.ToTable("resume_downloads");
        builder.HasKey(r => r.Id);

        builder.Property(r => r.Id)
            .HasColumnName("id")
            .HasDefaultValueSql("gen_random_uuid()")
            .ValueGeneratedOnAdd();

        builder.Property(r => r.ResumeVersion)
            .HasColumnName("resume_version")
            .HasDefaultValue(ResumeDownload.DefaultVersion)
            .IsRequired();

        builder.Property(r => r.Source)
            .HasColumnName("source");

        builder.Property(r => r.DownloadedAt)
            .HasColumnName("downloaded_at")
            .HasDefaultValueSql("NOW()");

        builder.HasIndex(r => r.DownloadedAt)
            .IsDescending()
            .HasDatabaseName("idx_resume_downloads_time");
    }
}
