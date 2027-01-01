using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Portfolio.Api.Modules.Settings.Domain;

namespace Portfolio.Api.Modules.Settings.Infrastructure;

public sealed class SiteSettingsConfiguration : IEntityTypeConfiguration<SiteSettings>
{
    public void Configure(EntityTypeBuilder<SiteSettings> builder)
    {
        builder.ToTable("site_settings");
        builder.HasKey(s => s.Id);

        builder.Property(s => s.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(s => s.ContactFormEnabled).HasColumnName("contact_form_enabled");
        builder.Property(s => s.MaintenanceMode).HasColumnName("maintenance_mode");
        builder.Property(s => s.OpenToWork).HasColumnName("open_to_work");
        builder.Property(s => s.AnnouncementText).HasColumnName("announcement_text");
        builder.Property(s => s.UpdatedAt).HasColumnName("updated_at");
    }
}
