using System.IO.Compression;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Extensions.FileProviders;

namespace Portfolio.Api.Hosting;

/// <summary>Serves the prerendered React build from wwwroot.</summary>
public static class StaticSite
{
    public static void AddStaticSite(this WebApplicationBuilder builder)
    {
        builder.Services.AddResponseCompression(options =>
        {
            options.EnableForHttps = true;
            options.MimeTypes = [.. ResponseCompressionDefaults.MimeTypes, "image/svg+xml", "application/manifest+json"];
        });
        builder.Services.Configure<BrotliCompressionProviderOptions>(options => options.Level = CompressionLevel.Optimal);
    }

    public static void UseStaticSite(this WebApplication app) => app.UseWhen(
        context => IsPublic(context.Request.Path),
        site =>
        {
            // Compression over HTTPS is safe here only because public pages contain no secret (BREACH).
            site.UseResponseCompression();

            // Serves /recruiter from /recruiter/index.html without a redirect.
            site.UseDefaultFiles(new DefaultFilesOptions
            {
                DefaultFileNames = ["index.html"],
                RedirectToAppendTrailingSlash = false
            });
            site.UseStaticFiles(new StaticFileOptions { OnPrepareResponse = SetCacheHeaders });
        });

    /// <summary>
    /// Shows the 404 page when no route matches. A catch-all route would be simpler, but it would also win over the 405
    /// and 415 answers of a route that matches only in part.
    /// </summary>
    public static void UseNotFoundPage(this WebApplication app) => app.Use((context, next) =>
        context.GetEndpoint() is null && !context.Request.Path.StartsWithSegments("/api")
            ? SendPageAsync(context, "404.html", StatusCodes.Status404NotFound)
            : next(context));

    public static async Task SendPageAsync(HttpContext context, string page, int statusCode = StatusCodes.Status200OK)
    {
        var file = context.RequestServices.GetRequiredService<IWebHostEnvironment>().WebRootFileProvider.GetFileInfo(page);
        if (!file.Exists)
        {
            context.Response.StatusCode = StatusCodes.Status404NotFound;
            return;
        }

        context.Response.StatusCode = statusCode;
        context.Response.ContentType = "text/html; charset=utf-8";
        context.Response.Headers.CacheControl = "no-cache";
        await context.Response.SendFileAsync(file, context.RequestAborted);
    }

    // The file provider ignores leading slashes, so "//admin/index.html" must be recognised as well.
    private static bool IsPublic(PathString path)
    {
        var normalized = new PathString("/" + path.Value?.TrimStart('/', '\\'));
        return !normalized.StartsWithSegments("/admin") && !normalized.StartsWithSegments("/api");
    }

    private static void SetCacheHeaders(StaticFileResponseContext file)
    {
        // Names under /assets contain a content hash. Everything else keeps its name when its content changes.
        file.Context.Response.Headers.CacheControl =
            file.Context.Request.Path.StartsWithSegments("/assets") ? "public, max-age=31536000, immutable"
            : file.File.Name.EndsWith(".html", StringComparison.OrdinalIgnoreCase) ? "no-cache"
            : "public, max-age=3600";
    }
}
