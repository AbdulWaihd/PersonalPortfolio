using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Portfolio.Api.Common.Outbox;

public sealed class OutboxEventConfiguration : IEntityTypeConfiguration<OutboxEvent>
{
    public void Configure(EntityTypeBuilder<OutboxEvent> builder)
    {
        builder.ToTable("outbox_events");
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(e => e.EventType).HasColumnName("event_type");
        builder.Property(e => e.Payload).HasColumnName("payload").HasColumnType("jsonb");
        builder.Property(e => e.CreatedAt).HasColumnName("created_at");
        builder.Property(e => e.ProcessedAt).HasColumnName("processed_at");

        // An expired worker must never overwrite a newer claim after its HTTP call returns.
        builder.Property(e => e.Status).HasColumnName("status").IsConcurrencyToken();
        builder.Property(e => e.Attempts).HasColumnName("attempts").IsConcurrencyToken();
        builder.Property(e => e.NextRetryAt).HasColumnName("next_retry_at")
            .HasDefaultValueSql("NOW()").IsConcurrencyToken();
    }
}
