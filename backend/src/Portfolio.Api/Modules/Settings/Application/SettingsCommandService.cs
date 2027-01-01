using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Portfolio.Api.Common.Persistence;
using Portfolio.Api.Modules.Settings.Domain;

namespace Portfolio.Api.Modules.Settings.Application;

public sealed class SettingsCommandService(PortfolioDbContext dbContext, ISettingsQueries queries)
{
    public async Task<PublicSettingsDto?> UpdateAsync(
        SettingsPatchRequest patch,
        string? announcementText,
        CancellationToken cancellationToken)
    {
        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        var updatedAt = DateTimeOffset.UtcNow;
        var updatedRows = await dbContext.SiteSettings.Where(settings => settings.Id == SiteSettings.SingletonId)
            .ExecuteUpdateAsync(setters =>
            {
                if (patch.ContactFormEnabled is bool contactFormEnabled)
                    setters.SetProperty(settings => settings.ContactFormEnabled, contactFormEnabled);
                if (patch.MaintenanceMode is bool maintenanceMode)
                    setters.SetProperty(settings => settings.MaintenanceMode, maintenanceMode);
                if (patch.OpenToWork is bool openToWork)
                    setters.SetProperty(settings => settings.OpenToWork, openToWork);
                if (patch.AnnouncementText.ValueKind != JsonValueKind.Undefined)
                    setters.SetProperty(settings => settings.AnnouncementText, announcementText);

                setters.SetProperty(settings => settings.UpdatedAt, updatedAt);
            }, cancellationToken);

        if (updatedRows == 0) return null;

        var result = await queries.GetPublicSettingsAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return result;
    }
}
