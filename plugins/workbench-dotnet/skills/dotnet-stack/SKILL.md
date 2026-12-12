---
name: dotnet-stack
description: .NET specifics for the workbench core skills - build/test commands, C# language server, EF Core and NHibernate data access, MassTransit/RabbitMQ/Azure Service Bus messaging traps. Use when working in a repository with .csproj or .sln files and a core skill (debug, review, sql-tune, refactor) needs .NET detail.
---

# .NET notes for the core skills

## Commands
- Build: `dotnet build`; test: `dotnet test` (one test: `dotnet test --filter "FullyQualifiedName~Name"`); format: `dotnet format` (one file: `dotnet format --include <file>`).
- Vulnerable packages: `dotnet list package --vulnerable --include-transitive`.
- Code knowledge: the official `csharp-lsp` plugin (needs `dotnet tool install -g csharp-ls`). Docs: Microsoft Learn MCP for .NET/Azure APIs, NuGet MCP for package versions published after the model's training.

## Debugging
- Read the whole exception chain: `InnerException`, `AggregateException.InnerExceptions`. The real cause is usually at the bottom.
- `NullReferenceException` after DI changes: check registration lifetimes (a scoped service captured by a singleton) before the call site.
- `async void` swallows exceptions; `.Result`/`.Wait()` can deadlock under a synchronization context.

## Data access (for sql-tune and review)
- EF Core: log SQL with `LogTo` in dev or `ToQueryString()`; `AsNoTracking()` for reads; watch N+1 from lazy loading and cartesian explosions from several `Include`s (`AsSplitQuery`); pending migrations with `dotnet ef migrations list`.
- NHibernate: `show_sql`/`format_sql`; N+1 from lazy collections; sessions leaking past the request.
- Optimistic concurrency shows up as `DbUpdateConcurrencyException`: reload and retry or surface it, never swallow it.

## Messaging (for messaging-reviewer)
- MassTransit: consumers implement `IConsumer<T>`; sagas use `MassTransitStateMachine<TState>` with `CorrelationId` mapped on every event. Enable the transactional outbox on the DbContext for publish-after-write. Configure `UseMessageRetry` with exception filters, and know where the `_error` queues go.
- RabbitMQ: unacked messages and prefetch; quorum queues for durability. Azure Service Bus: lock duration vs processing time, sessions for ordering, the dead-letter sub-queue.
