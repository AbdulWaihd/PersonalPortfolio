using System.Text.Json;
using Portfolio.Api.Modules.Settings.Application;

namespace Portfolio.UnitTests;

public sealed class SettingsTests
{
    private static SettingsPatchRequest Patch(object? value) =>
        new(null, null, null, JsonSerializer.SerializeToElement(value));

    [Theory]
    [InlineData(" display this ", "display this")]
    [InlineData("  ", null)]
    [InlineData(null, null)]
    public void Trim_or_clear_announcement(string? value, string? expected)
    {
        Assert.True(Patch(value).TryGetAnnouncement(out var normalized));
        Assert.Equal(expected, normalized);
    }

    [Fact]
    public void Limit_is_500_characters_after_trimming()
    {
        var limit = new string('a', 500);
        Assert.True(Patch($" {limit} ").TryGetAnnouncement(out var normalized));
        Assert.Equal(limit, normalized);
        Assert.False(Patch(limit + "b").TryGetAnnouncement(out _));
    }

    [Theory]
    [InlineData("null\0byte")]
    [InlineData(42)]
    [InlineData(false)]
    public void Rejects_non_text_or_embedded_nul(object value) =>
        Assert.False(Patch(value).TryGetAnnouncement(out _));
}
