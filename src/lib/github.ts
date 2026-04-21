const GITHUB_API = "https://api.github.com";

let token: string | null = null;

export function setGithubToken(t: string) {
  token = t;
}

export function getGithubToken(): string | null {
  return token;
}

export async function createIssue(
  repo: string,
  title: string,
  body: string,
  labels: string[] = []
): Promise<{ url: string; number: number }> {
  if (!token) throw new Error("[github] No token set. Run: /auth <github_token>");

  const res = await fetch(`${GITHUB_API}/repos/${repo}/issues`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/vnd.github.v3+json",
    },
    body: JSON.stringify({ title, body, labels }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`[github] ${res.status}: ${err}`);
  }

  const data = await res.json();
  return { url: data.html_url, number: data.number };
}
