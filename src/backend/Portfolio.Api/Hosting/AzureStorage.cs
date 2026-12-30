using Azure.Core;
using Azure.Data.Tables;
using Azure.Identity;
using Azure.Storage.Blobs;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Options;
using Portfolio.Api.Analytics;

namespace Portfolio.Api.Hosting;

public sealed class StorageOptions
{
    public Uri? TableServiceUri { get; init; }

    public Uri? BlobServiceUri { get; init; }

    public string? ManagedIdentityClientId { get; init; }

    /// <summary>For the Azurite emulator only.</summary>
    public string? ConnectionString { get; init; }
}

public static class AzureStorage
{
    private const string TableName = "Analytics";
    private const string KeyContainerName = "dataprotection";

    /// <summary>
    /// Registers storage clients without calling storage. When nothing is configured the site still runs and only
    /// analytics is unavailable.
    /// </summary>
    public static void AddAzureStorage(this WebApplicationBuilder builder)
    {
        var options = builder.Configuration.GetSection("Storage").Get<StorageOptions>() ?? new StorageOptions();
        var hasConnectionString = !string.IsNullOrWhiteSpace(options.ConnectionString);

        if (hasConnectionString && !builder.Environment.IsLocal())
        {
            throw new InvalidOperationException(
                "Storage:ConnectionString is only for the local emulator. Set Storage:TableServiceUri and Storage:BlobServiceUri.");
        }

        TokenCredential credential = builder.Environment.IsLocal()
            ? new DefaultAzureCredential()
            : new ManagedIdentityCredential(string.IsNullOrWhiteSpace(options.ManagedIdentityClientId)
                ? ManagedIdentityId.SystemAssigned
                : ManagedIdentityId.FromUserAssignedClientId(options.ManagedIdentityClientId));

        var tables = hasConnectionString ? new TableServiceClient(options.ConnectionString, FailFast(new TableClientOptions()))
            : options.TableServiceUri is not null ? new TableServiceClient(options.TableServiceUri, credential, FailFast(new TableClientOptions()))
            : null;
        var blobs = hasConnectionString ? new BlobServiceClient(options.ConnectionString, FailFast(new BlobClientOptions()))
            : options.BlobServiceUri is not null ? new BlobServiceClient(options.BlobServiceUri, credential, FailFast(new BlobClientOptions()))
            : null;

        builder.Services.AddSingleton(services => new AnalyticsStore(
            tables?.GetTableClient(TableName),
            services.GetRequiredService<IOptions<AnalyticsOptions>>().Value));
        builder.Services.AddSingleton<StorageHealthCheck>();
        builder.Services.AddHealthChecks()
            .AddCheck<StorageHealthCheck>("storage", HealthStatus.Degraded, tags: [], timeout: TimeSpan.FromSeconds(3));

        if (blobs is not null)
        {
            builder.PersistSessionKeys(blobs.GetBlobContainerClient(KeyContainerName));
        }
    }

    /// <summary>Replicas share the session keys, and the keys survive scale to zero.</summary>
    private static void PersistSessionKeys(this WebApplicationBuilder builder, BlobContainerClient container)
    {
        builder.Services.AddSingleton(container);
        builder.Services.AddDataProtection()
            .SetApplicationName("Portfolio")
            .PersistKeysToAzureBlobStorage(container.GetBlobClient("keys.xml"));

        // The framework loads the keys before Kestrel starts to listen. Only the admin session needs them, so without
        // this line every cold start of the public site would wait for Blob Storage.
        builder.Services.Remove(builder.Services.Single(service =>
            service.ImplementationType?.Name == "DataProtectionHostedService"));
    }

    private static TOptions FailFast<TOptions>(TOptions options) where TOptions : ClientOptions
    {
        options.Retry.MaxRetries = 1;
        options.Retry.Delay = TimeSpan.FromMilliseconds(100);
        options.Retry.NetworkTimeout = TimeSpan.FromSeconds(2);
        return options;
    }
}
