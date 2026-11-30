import { http, HttpResponse } from "msw";

export const environmentHandlers = [http.get("/api/ui/environment", () => HttpResponse.json(null))];
