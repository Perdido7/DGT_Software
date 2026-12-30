namespace Portfolio.Api.Hosting;

public static class CrossSiteGuard
{
    /// <summary>
    /// Refuses state-changing requests that a browser marks as coming from another site. Clients that do not send
    /// Sec-Fetch-Site are allowed. Runs after authentication, because the Entra ID response is a legitimate cross-site
    /// POST that the OpenID Connect handler answers itself and protects with state and nonce.
    /// </summary>
    public static void UseCrossSiteGuard(this WebApplication app) => app.Use((context, next) =>
    {
        var method = context.Request.Method;
        var isSafeMethod = HttpMethods.IsGet(method) || HttpMethods.IsHead(method) || HttpMethods.IsOptions(method);
        var site = context.Request.Headers["Sec-Fetch-Site"].ToString();

        if (isSafeMethod || site is "" or "same-origin" or "none")
        {
            return next(context);
        }

        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return Task.CompletedTask;
    });
}
