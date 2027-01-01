using System.Security.Claims;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Cors;
using Microsoft.AspNetCore.Http.HttpResults;
using Portfolio.Api.Common.Http;
using Portfolio.Api.Modules.Auth.Application;
using Portfolio.Api.Modules.Auth.Infrastructure;

namespace Portfolio.Api.Modules.Auth.Endpoints;

public static class OwnerAuthEndpoints
{
    public static IEndpointRouteBuilder MapOwnerAuthEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var auth = endpoints.MapGroup("/api/v1/auth")
            .WithTags("Owner authentication")
            .WithMetadata(new DisableCorsAttribute())
            .AddEndpointFilter<ValidateCsrfFilter>();

        auth.MapGet("/csrf", (HttpContext context, IAntiforgery antiforgery) =>
            TypedResults.Ok(new CsrfTokenResponse(antiforgery.GetAndStoreTokens(context).RequestToken!)));

        auth.MapPost("/login", LoginAsync).RequireRateLimiting(RateLimitingExtensions.LoginPolicy)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status429TooManyRequests);

        auth.MapGet("/me", (ClaimsPrincipal owner) =>
            TypedResults.Ok(new OwnerSession(owner.FindFirstValue(ClaimTypes.Email)!)))
            .RequireAuthorization(OwnerAuthExtensions.OwnerPolicy);

        auth.MapPost("/logout", async (HttpContext context) =>
        {
            await context.SignOutAsync();
            return TypedResults.NoContent();
        }).RequireAuthorization(OwnerAuthExtensions.OwnerPolicy)
            .ProducesProblem(StatusCodes.Status400BadRequest);

        return endpoints;
    }

    private static async Task<Results<Ok<OwnerSession>, ProblemHttpResult>> LoginAsync(
        LoginRequest request,
        HttpContext context,
        OwnerAuthService authService,
        CancellationToken cancellationToken)
    {
        var owner = await authService.VerifyLoginAsync(request.Email, request.Password, cancellationToken);
        if (owner is null)
        {
            return TypedResults.Problem(
                statusCode: StatusCodes.Status401Unauthorized,
                title: "Sign-in failed",
                detail: "The email or password is incorrect.");
        }

        var identity = new ClaimsIdentity(
            [new(ClaimTypes.NameIdentifier, owner.Id.ToString()),
             new(ClaimTypes.Email, owner.Email),
             new(ClaimTypes.Role, OwnerAuthExtensions.OwnerRole)],
            CookieAuthenticationDefaults.AuthenticationScheme);

        await context.SignInAsync(new ClaimsPrincipal(identity));
        return TypedResults.Ok(new OwnerSession(owner.Email));
    }

    private sealed record LoginRequest(string? Email, string? Password);
    private sealed record OwnerSession(string Email);
    private sealed record CsrfTokenResponse(string Token);
}
