namespace Portfolio.Api.Hosting;

public static class LocalEnvironment
{
    public const string Testing = "Testing";

    /// <summary>Only these environments may use the local administrator and a storage connection string.</summary>
    public static bool IsLocal(this IHostEnvironment environment) =>
        environment.IsDevelopment() || environment.IsEnvironment(Testing);
}
