namespace Portfolio.Api.Hosting;

public static class SecurityHeaders
{
    // 'unsafe-inline' is limited to styles: React components set style attributes.
    private const string ContentSecurityPolicy =
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
        "font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; " +
        "form-action 'self'; frame-ancestors 'none'";

    public static void UseSecurityHeaders(this WebApplication app)
    {
        var useHsts = !app.Environment.IsLocal();

        app.Use((context, next) =>
        {
            // OnStarting, because the exception handler clears headers that are already set.
            context.Response.OnStarting(() =>
            {
                var headers = context.Response.Headers;
                headers.XContentTypeOptions = "nosniff";
                headers.ContentSecurityPolicy = ContentSecurityPolicy;
                headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
                headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=(), usb=()";
                headers["Cross-Origin-Opener-Policy"] = "same-origin";

                // Never over plain HTTP: it would break a container opened on http://localhost.
                if (context.Request.IsHttps)
                {
                    headers.ContentSecurityPolicy = ContentSecurityPolicy + "; upgrade-insecure-requests";
                    if (useHsts)
                    {
                        headers.StrictTransportSecurity = "max-age=31536000";
                    }
                }

                if (context.Request.Path.StartsWithSegments("/admin") || context.Request.Path.StartsWithSegments("/api"))
                {
                    headers["X-Robots-Tag"] = "noindex, nofollow";
                    headers.CacheControl = "no-store";
                }

                return Task.CompletedTask;
            });

            return next(context);
        });
    }
}
