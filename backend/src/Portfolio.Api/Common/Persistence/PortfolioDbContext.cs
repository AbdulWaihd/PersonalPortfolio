using Microsoft.EntityFrameworkCore;
using Portfolio.Api.Common.Outbox;
using Portfolio.Api.Modules.Auth.Domain;
using Portfolio.Api.Modules.Contact.Domain;
using Portfolio.Api.Modules.Portfolio.Domain;
using Portfolio.Api.Modules.Settings.Domain;

namespace Portfolio.Api.Common.Persistence;

/// <summary>
/// Shared DbContext for the Modular Monolith (ADR-001).
/// Each module owns its entities and IEntityTypeConfiguration mappings;
/// sharing one DbContext keeps single-DB transactions strictly ACID.
/// </summary>
public sealed class PortfolioDbContext(DbContextOptions<PortfolioDbContext> options) : DbContext(options)
{
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<Technology> Technologies => Set<Technology>();
    public DbSet<ProjectTechnology> ProjectTechnologies => Set<ProjectTechnology>();
    public DbSet<Experience> Experience => Set<Experience>();
    public DbSet<Education> Education => Set<Education>();
    public DbSet<Certification> Certifications => Set<Certification>();
    public DbSet<ResumeDownload> ResumeDownloads => Set<ResumeDownload>();
    public DbSet<SiteCustomization> SiteCustomization => Set<SiteCustomization>();
    public DbSet<SiteSettings> SiteSettings => Set<SiteSettings>();
    public DbSet<ContactInquiry> ContactInquiries => Set<ContactInquiry>();
    public DbSet<OutboxEvent> OutboxEvents => Set<OutboxEvent>();
    public DbSet<AdminUser> AdminUsers => Set<AdminUser>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(PortfolioDbContext).Assembly);
    }
}
