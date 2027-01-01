namespace Portfolio.Api.Common.Outbox;

public sealed class OutboxEvent
{
    public const string Pending = "pending";
    public const string Processing = "processing";
    public const string Processed = "processed";
    public const string Failed = "failed";

    public Guid Id { get; init; } = Guid.NewGuid();
    public required string EventType { get; init; }
    public required string Payload { get; init; }
    public required DateTimeOffset CreatedAt { get; init; }
    public string Status { get; set; } = Pending;
    public int Attempts { get; set; }
    public DateTimeOffset NextRetryAt { get; set; }
    public DateTimeOffset? ProcessedAt { get; set; }
}
