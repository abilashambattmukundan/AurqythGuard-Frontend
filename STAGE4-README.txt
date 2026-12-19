AurqythGuard Frontend — Stage 4 patch

Apply from the AurqythGuard-Frontend repository root:
  Expand-Archive -Path "$HOME\Downloads\AurqythGuard-Frontend-stage4-routes-territories.zip" -DestinationPath . -Force

Then run:
  npm run typecheck
  npm run test
  npm run build

This patch adds the route and territory management UI and its proposed API contract.
The API endpoints in contracts/routes-territories-api-contract.md are not yet implemented
by the backend. Until backend implementation, the page will show the actual API error state.
No demo records or fake success responses are generated.
