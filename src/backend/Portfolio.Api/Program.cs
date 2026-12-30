using Portfolio.Api.Admin;
using Portfolio.Api.Analytics;
using Portfolio.Api.Hosting;

var builder = WebApplication.CreateBuilder(args);

builder.WebHost.ConfigureKestrel(kestrel =>
{
    kestrel.AddServerHeader = false;
    kestrel.Limits.MaxRequestBodySize = 64 * 1024;
});

// A malformed body is an expected answer (400) in every environment, not an exception page.
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = false);
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<StorageExceptionHandler>();
builder.Services.AddSingleton(TimeProvider.System);

builder.AddContainerAppsProxy();
builder.AddStaticSite();
builder.AddAnalyticsRateLimits();
builder.AddAnalytics();
builder.AddAdminAuthentication();
builder.AddAzureStorage();

if (!builder.Environment.IsProduction())
{
    builder.Services.AddOpenApi();
}

var app = builder.Build();

app.UseForwardedHeaders();
app.UseSecurityHeaders();
app.UseExceptionHandler();
app.UseStatusCodePages();

// Static files come before routing and authentication: a public page never waits for the session key ring.
app.UseStaticSite();

app.UseRouting();
app.UseRateLimiter();
app.UseAuthentication();
app.UseCrossSiteGuard();
app.UseAuthorization();
app.UseNotFoundPage();

app.MapHealth();
app.MapAnalyticsEvents();
app.MapAdminApi();
app.MapAdminPages();

if (!app.Environment.IsProduction())
{
    app.MapOpenApi();
}

app.Run();
