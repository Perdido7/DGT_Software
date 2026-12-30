using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Authorization;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Portfolio.Api.Hosting;

namespace Portfolio.Api.Admin;

public sealed class EntraOptions
{
    /// <summary>A GUID on purpose: "common" or "organizations" would accept accounts of any tenant.</summary>
    public Guid? TenantId { get; init; }

    public Guid? ClientId { get; init; }

    /// <summary>Object ids of accounts that are administrators without the application role.</summary>
    public string[] AdminObjectIds { get; init; } = [];
}

public enum AuthMode
{
    /// <summary>Entra ID is not configured: nobody can sign in, and the public site works.</summary>
    Disabled,
    Entra,
    Development
}

public sealed record AdminAuth(AuthMode Mode);

public static class AdminAuthentication
{
    public const string AdminPolicy = "AnalyticsAdmin";
    public const string AdminRole = "Analytics.Admin";
    public const string SignInPath = "/admin/signin";
    public const string SignOutPath = "/admin/signout";

    // Short claim names, exactly as they appear in the Entra ID token.
    public const string NameClaim = "name";
    public const string RoleClaim = "roles";
    public const string ObjectIdClaim = "oid";

    public static void AddAdminAuthentication(this WebApplicationBuilder builder)
    {
        var entra = builder.Configuration.GetSection("Entra").Get<EntraOptions>() ?? new EntraOptions();
        var mode = GetMode(builder, entra);
        builder.Services.AddSingleton(new AdminAuth(mode));

        var authentication = builder.Services
            .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
            .AddCookie(options => ConfigureSession(options, mode));

        if (mode == AuthMode.Entra)
        {
            authentication.AddOpenIdConnect(options => ConfigureEntra(options, entra.TenantId!.Value, entra.ClientId!.Value));
        }

        builder.Services.AddAuthorizationBuilder().AddPolicy(AdminPolicy, policy => policy
            .RequireAuthenticatedUser()
            .RequireAssertion(context => mode != AuthMode.Disabled && IsAdmin(context.User, entra.AdminObjectIds)));
    }

    public static bool IsAdmin(ClaimsPrincipal user, IEnumerable<string> adminObjectIds) =>
        user.HasClaim(RoleClaim, AdminRole)
        || (user.FindFirstValue(ObjectIdClaim) is { Length: > 0 } objectId
            && adminObjectIds.Contains(objectId, StringComparer.OrdinalIgnoreCase));

    private static AuthMode GetMode(WebApplicationBuilder builder, EntraOptions entra)
    {
        if (string.Equals(builder.Configuration["Auth:Mode"], nameof(AuthMode.Development), StringComparison.OrdinalIgnoreCase))
        {
            return builder.Environment.IsLocal()
                ? AuthMode.Development
                : throw new InvalidOperationException(
                    "Auth:Mode=Development signs in anyone as an administrator. It is allowed only in the Development and Testing environments.");
        }

        return entra is { TenantId: not null, ClientId: not null } ? AuthMode.Entra : AuthMode.Disabled;
    }

    private static void ConfigureSession(CookieAuthenticationOptions options, AuthMode mode)
    {
        // The local administrator runs on http://127.0.0.1, where not every browser accepts a Secure cookie.
        var isLocal = mode == AuthMode.Development;
        options.Cookie.Name = isLocal ? "portfolio-admin-local" : "__Host-portfolio-admin";
        options.Cookie.SecurePolicy = isLocal ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
        options.Cookie.Path = "/";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;

        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.SlidingExpiration = false;
        options.LoginPath = SignInPath;
        options.LogoutPath = SignOutPath;
        options.ReturnUrlParameter = "returnUrl";

        options.Events.OnRedirectToLogin = context =>
        {
            if (IsApi(context.Request))
            {
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            }
            else
            {
                context.Response.Redirect(context.RedirectUri);
            }

            return Task.CompletedTask;
        };
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return IsApi(context.Request)
                ? Task.CompletedTask
                : context.Response.WriteAsync("This account is signed in but is not an administrator of this site.");
        };
    }

    /// <summary>
    /// Sign-in only. The application needs to know who the administrator is and never calls another API, so it asks for
    /// an ID token alone. No code is exchanged, and therefore no client secret exists.
    /// </summary>
    private static void ConfigureEntra(OpenIdConnectOptions options, Guid tenantId, Guid clientId)
    {
        options.Authority = $"https://login.microsoftonline.com/{tenantId}/v2.0";
        options.ClientId = clientId.ToString();
        options.ResponseType = OpenIdConnectResponseType.IdToken;
        options.ResponseMode = OpenIdConnectResponseMode.FormPost;
        options.BackchannelTimeout = TimeSpan.FromSeconds(10);

        options.MapInboundClaims = false;
        options.TokenValidationParameters.NameClaimType = NameClaim;
        options.TokenValidationParameters.RoleClaimType = RoleClaim;
        options.TokenValidationParameters.ValidIssuer = options.Authority;

        // Reached when the user cancels, or when the token, state or nonce is not valid.
        options.Events.OnRemoteFailure = context =>
        {
            context.HandleResponse();
            return TypedResults.Problem(title: "Sign-in failed", statusCode: StatusCodes.Status401Unauthorized)
                .ExecuteAsync(context.HttpContext);
        };
    }

    private static bool IsApi(HttpRequest request) => request.Path.StartsWithSegments("/api");
}
