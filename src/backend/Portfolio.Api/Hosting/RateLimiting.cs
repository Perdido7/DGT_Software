using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Threading.RateLimiting;

namespace Portfolio.Api.Hosting;

public sealed class RateLimitOptions
{
    public int PerClientPerMinute { get; init; } = 120;

    public int GlobalPerMinute { get; init; } = 1200;
}

public static class RateLimiting
{
    /// <summary>
    /// Limits only the anonymous write endpoint, so a flood of events cannot lock the administrator out. The client
    /// limit is checked first: one noisy client is refused before it can use up the global allowance. Client addresses
    /// stay in the memory of the limiter, which forgets idle ones; they are never logged or stored.
    /// </summary>
    public static void AddAnalyticsRateLimits(this WebApplicationBuilder builder)
    {
        var limits = builder.Configuration.GetSection("RateLimits").Get<RateLimitOptions>() ?? new RateLimitOptions();

        builder.Services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = (rejected, _) =>
            {
                if (rejected.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                {
                    rejected.HttpContext.Response.Headers.RetryAfter =
                        Math.Ceiling(retryAfter.TotalSeconds).ToString(CultureInfo.InvariantCulture);
                }

                return ValueTask.CompletedTask;
            };
            options.GlobalLimiter = PartitionedRateLimiter.CreateChained(
                PerMinute(limits.PerClientPerMinute, context => ClientKey(context.Connection.RemoteIpAddress)),
                PerMinute(limits.GlobalPerMinute, _ => "all clients"));
        });
    }

    /// <summary>One IPv6 subscriber usually owns a whole /64 network, so the last 64 bits are ignored.</summary>
    public static string ClientKey(IPAddress? address)
    {
        if (address is null)
        {
            return "unknown";
        }

        if (address.IsIPv4MappedToIPv6 || address.AddressFamily == AddressFamily.InterNetwork)
        {
            return address.MapToIPv4().ToString();
        }

        return Convert.ToHexString(address.GetAddressBytes().AsSpan(0, 8));
    }

    private static PartitionedRateLimiter<HttpContext> PerMinute(int permits, Func<HttpContext, string> partitionKey) =>
        PartitionedRateLimiter.Create<HttpContext, string>(context =>
            context.Request.Path.StartsWithSegments("/api/analytics")
                ? RateLimitPartition.GetFixedWindowLimiter(partitionKey(context), _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = permits,
                    Window = TimeSpan.FromMinutes(1)
                })
                : RateLimitPartition.GetNoLimiter("unlimited"));
}
