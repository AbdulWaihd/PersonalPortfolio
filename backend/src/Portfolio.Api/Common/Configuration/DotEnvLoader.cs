namespace Portfolio.Api.Common.Configuration;

/// <summary>
/// Minimal zero-dependency .env loader for local development.
/// Walks upward from the working directory (and binary base directory) to locate a repo-root .env file.
/// Existing environment variables always take precedence so Docker, CI, and Render config cannot be overridden.
/// </summary>
public static class DotEnvLoader
{
    private const int MaxParentDepth = 6;

    public static void LoadFromAncestor()
    {
        var envFilePath = FindDotEnv(Directory.GetCurrentDirectory())
            ?? FindDotEnv(AppContext.BaseDirectory);

        if (envFilePath is null)
        {
            return;
        }

        foreach (var rawLine in File.ReadLines(envFilePath))
        {
            var line = rawLine.Trim();
            if (line.Length == 0 || line.StartsWith('#'))
            {
                continue;
            }

            if (line.StartsWith("export ", StringComparison.Ordinal))
            {
                line = line["export ".Length..].TrimStart();
            }

            var separatorIndex = line.IndexOf('=');
            if (separatorIndex <= 0)
            {
                continue;
            }

            var key = line[..separatorIndex].Trim();
            var value = line[(separatorIndex + 1)..].Trim();

            if (key.Length == 0 || Environment.GetEnvironmentVariable(key) is not null)
            {
                continue;
            }

            if (value.Length >= 2 &&
                ((value.StartsWith('"') && value.EndsWith('"')) ||
                 (value.StartsWith('\'') && value.EndsWith('\''))))
            {
                value = value[1..^1];
            }

            Environment.SetEnvironmentVariable(key, value);
        }
    }

    private static string? FindDotEnv(string startDirectory)
    {
        var current = new DirectoryInfo(startDirectory);
        for (var depth = 0; current is not null && depth < MaxParentDepth; depth++)
        {
            var candidate = Path.Combine(current.FullName, ".env");
            if (File.Exists(candidate))
            {
                return candidate;
            }

            // Stop at repository root boundary to avoid wandering into unrelated parent folders.
            if (Directory.Exists(Path.Combine(current.FullName, ".git")))
            {
                return null;
            }

            current = current.Parent;
        }

        return null;
    }
}
