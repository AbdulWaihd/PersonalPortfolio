using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Portfolio.Api.Modules.Contact.Domain;

namespace Portfolio.Api.Modules.Contact.Infrastructure;

public sealed class ContactInquiryConfiguration : IEntityTypeConfiguration<ContactInquiry>
{
    public void Configure(EntityTypeBuilder<ContactInquiry> builder)
    {
        builder.ToTable("contact_inquiries");
        builder.HasKey(c => c.Id);

        builder.Property(c => c.Id)
            .HasColumnName("id")
            .HasDefaultValueSql("gen_random_uuid()")
            .ValueGeneratedOnAdd();

        builder.Property(c => c.SenderName)
            .HasColumnName("sender_name")
            .IsRequired();

        builder.Property(c => c.SenderEmail)
            .HasColumnName("sender_email")
            .IsRequired();

        builder.Property(c => c.Message)
            .HasColumnName("message")
            .IsRequired();

        builder.Property(c => c.Status)
            .HasColumnName("status")
            .HasDefaultValue(ContactInquiry.StatusNew)
            .IsRequired();

        builder.Property(c => c.CreatedAt)
            .HasColumnName("created_at")
            .HasDefaultValueSql("NOW()");

        builder.HasIndex(c => new { c.Status, c.CreatedAt })
            .IsDescending(false, true)
            .HasDatabaseName("idx_contact_inquiries_status_created");
    }
}
