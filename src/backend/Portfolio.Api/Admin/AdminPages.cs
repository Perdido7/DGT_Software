using System.Security.Claims;
using Azure.Storage.Blobs;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Http.HttpResults;
using Portfolio.Api.Hosting;

namespace Portfolio.Api.Admin;

public static class AdminPages
{
    private const string DefaultPage = "/admin/analytics";

    /// <summary>Without a way to sign in there are no admin pages, and /admin answers 404 like any unknown path.</summary>
    public static void MapAdminPages(this WebApplication app)
    {
        if (app.Services.GetRequiredService<AdminAuth>().Mode == AuthMode.Disabled)
        {
            return;
        }

        app.MapGet(AdminAuthentication.SignInPath, SignInAsync).AllowAnonymous().ExcludeFromDescription();
        app.MapPost(AdminAuthentication.SignOutPath, SignOut).AllowAnonymous().ExcludeFromDescription();

        // The dashboard shell is a prerendered file, but only this route may serve it.
        app.MapGet("/admin/{**path}", (HttpContext context) => StaticSite.SendPageAsync(context, "admin/index.html"))
            .RequireAuthorization(AdminAuthentication.AdminPolicy)
            .ExcludeFromDescription();
    }

    private static async Task<Results<ChallengeHttpResult, SignInHttpResult>> SignInAsync(
        string? returnUrl, AdminAuth auth, IServiceProvider services, CancellationToken cancellationToken)
    {
        var properties = new AuthenticationProperties
        {
            RedirectUri = RedirectHttpResult.IsLocalUrl(returnUrl) ? returnUrl : DefaultPage
        };

        // Signing in is the first thing that writes a session key, and the key store does not create its container.
        if (services.GetService<BlobContainerClient>() is { } keys && !await keys.ExistsAsync(cancellationToken))
        {
            await keys.CreateIfNotExistsAsync(cancellationToken: cancellationToken);
        }

        if (auth.Mode == AuthMode.Entra)
        {
            return TypedResults.Challenge(properties, [OpenIdConnectDefaults.AuthenticationScheme]);
        }

        var localAdmin = new ClaimsIdentity(
            [
                new Claim(AdminAuthentication.NameClaim, "Local administrator"),
                new Claim(AdminAuthentication.RoleClaim, AdminAuthentication.AdminRole)
            ],
            authenticationType: nameof(AuthMode.Development),
            AdminAuthentication.NameClaim,
            AdminAuthentication.RoleClaim);
        return TypedResults.SignIn(new ClaimsPrincipal(localAdmin), properties, CookieAuthenticationDefaults.AuthenticationScheme);
    }

    /// <summary>Ends the session of this site only. The cross-site guard has already refused requests from other sites.</summary>
    private static SignOutHttpResult SignOut() => TypedResults.SignOut(
        new AuthenticationProperties { RedirectUri = "/" }, [CookieAuthenticationDefaults.AuthenticationScheme]);
}
