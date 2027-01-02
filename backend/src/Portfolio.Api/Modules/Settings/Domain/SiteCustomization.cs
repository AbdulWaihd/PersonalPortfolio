using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Portfolio.Api.Modules.Settings.Domain;

public sealed class SiteCustomization
{
    public int Id { get; set; }
    public int Revision { get; set; }
    public string Document { get; set; } = "{}";
}

public sealed class SiteCustomizationConfiguration : IEntityTypeConfiguration<SiteCustomization>
{
    public void Configure(EntityTypeBuilder<SiteCustomization> builder)
    {
        builder.ToTable("site_customization");
        builder.Property(s => s.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(s => s.Revision).HasColumnName("revision");
        builder.Property(s => s.Document).HasColumnName("document").HasColumnType("jsonb");
    }
}
