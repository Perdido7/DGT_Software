using System.Diagnostics.CodeAnalysis;
using System.IO.Compression;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Extensions.FileProviders;

namespace Portfolio.Api.Hosting;

/// <summary>Serves the prerendered React build from wwwroot.</summary>
public static class StaticSite
{
    private const string Precompressed = ".br";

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
            site.Use(PreferPrecompressedFile);
            site.UseStaticFiles(new StaticFileOptions { ContentTypeProvider = new SiteContentTypes(), OnPrepareResponse = SetHeaders });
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

    // The build stores the text files compressed as far as Brotli can, which would take too long for every request.
    // Other encodings are still produced here on the fly.
    private static Task PreferPrecompressedFile(HttpContext context, RequestDelegate next)
    {
        var request = context.Request;
        if ((HttpMethods.IsGet(request.Method) || HttpMethods.IsHead(request.Method))
            && context.RequestServices.GetRequiredService<IWebHostEnvironment>().WebRootFileProvider.GetFileInfo(request.Path + Precompressed).Exists)
        {
            context.Response.Headers.Vary = "Accept-Encoding";
            if (request.GetTypedHeaders().AcceptEncoding.Any(encoding => encoding.Value == "br" && encoding.Quality != 0))
            {
                request.Path += Precompressed;
            }
        }

        return next(context);
    }

    // The file provider ignores leading slashes, so "//admin/index.html" must be recognised as well.
    private static bool IsPublic(PathString path)
    {
        var normalized = new PathString("/" + path.Value?.TrimStart('/', '\\'));
        return !normalized.StartsWithSegments("/admin") && !normalized.StartsWithSegments("/api");
    }

    private static void SetHeaders(StaticFileResponseContext file)
    {
        var headers = file.Context.Response.Headers;
        var name = file.File.Name;
        if (name.EndsWith(Precompressed, StringComparison.Ordinal))
        {
            name = name[..^Precompressed.Length];
            headers.ContentEncoding = "br";
        }

        // Names under /assets contain a content hash. Everything else keeps its name when its content changes.
        headers.CacheControl =
            file.Context.Request.Path.StartsWithSegments("/assets") ? "public, max-age=31536000, immutable"
            : name.EndsWith(".html", StringComparison.OrdinalIgnoreCase) ? "no-cache"
            : "public, max-age=3600";
    }

    /// <summary>A precompressed file has the type of the original one.</summary>
    private sealed class SiteContentTypes : IContentTypeProvider
    {
        private readonly FileExtensionContentTypeProvider _types = new();

        public bool TryGetContentType(string subpath, [MaybeNullWhen(false)] out string contentType) =>
            _types.TryGetContentType(subpath.EndsWith(Precompressed, StringComparison.Ordinal) ? subpath[..^Precompressed.Length] : subpath, out contentType);
    }
}
