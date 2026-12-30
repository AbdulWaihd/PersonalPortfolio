using Microsoft.EntityFrameworkCore;
using Portfolio.Api.Common.Persistence;
using Portfolio.Api.Modules.Settings.Domain;

namespace Portfolio.Api.Modules.Settings.Application;

public sealed class SettingsQueryService(PortfolioDbContext dbContext) : ISettingsQueries
{
    public async Task<PublicSettingsDto?> GetPublicSettingsAsync(CancellationToken cancellationToken)
    {
        return await dbContext.SiteSettings
            .AsNoTracking()
            .Where(s => s.Id == SiteSettings.SingletonId)
            .Select(s => new PublicSettingsDto(
                s.ContactFormEnabled,
                s.MaintenanceMode,
                s.OpenToWork,
                s.AnnouncementText))
            .SingleOrDefaultAsync(cancellationToken);
    }
}
