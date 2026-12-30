using Microsoft.AspNetCore.HttpOverrides;

namespace Portfolio.Api.Hosting;

public static class ContainerAppsProxy
{
    /// <summary>
    /// The Container Apps ingress has no fixed address, so no proxy address can be listed. It appends the address it saw
    /// to X-Forwarded-For; reading only that last entry (ForwardLimit = 1) means a client cannot forge its own.
    /// </summary>
    public static void AddContainerAppsProxy(this WebApplicationBuilder builder)
    {
        if (builder.Environment.IsLocal())
        {
            return;
        }

        builder.Services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
            options.ForwardLimit = 1;
            options.KnownIPNetworks.Clear();
            options.KnownProxies.Clear();
        });
    }
}
