namespace Portfolio.Api.Modules.Settings.Application;

public interface ISettingsQueries
{
    Task<PublicSettingsDto?> GetPublicSettingsAsync(CancellationToken cancellationToken);
}
