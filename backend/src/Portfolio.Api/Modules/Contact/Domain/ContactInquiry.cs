namespace Portfolio.Api.Modules.Contact.Domain;

/// <summary>
/// Persisted contact inquiry entity mapped to contact_inquiries.
/// Length constants mirror sql/01_schema.sql CHECK constraints as a single source of truth.
/// </summary>
public sealed class ContactInquiry
{
    public const string StatusNew = "new";
    public const string StatusRead = "read";
    public const string StatusReplied = "replied";
    public const string StatusArchived = "archived";

    public const int SenderNameMinLength = 2;
    public const int SenderNameMaxLength = 120;
    public const int SenderEmailMinLength = 5;
    public const int SenderEmailMaxLength = 254;
    public const int MessageMinLength = 10;
    public const int MessageMaxLength = 4000;

    public Guid Id { get; set; }
    public required string SenderName { get; set; }
    public required string SenderEmail { get; set; }
    public required string Message { get; set; }
    public string Status { get; set; } = StatusNew;
    public DateTimeOffset CreatedAt { get; set; }
}
