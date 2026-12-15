// Removes everything the end-to-end tests created: files first (deleting rows never deletes
// files), then E2E courses, E2E chat messages and e2e-… accounts.
import { authAdmin, localStack } from './support';

const buckets = [
  'studium-lecture-videos',
  'studium-assignment-files',
  'studium-submissions',
  'studium-course-covers',
];

export default async function teardown() {
  const { url, secret } = localStack();
  const headers = {
    apikey: secret,
    Authorization: `Bearer ${secret}`,
    'Content-Type': 'application/json',
  };
  const rest = (path: string, init: RequestInit = {}) =>
    fetch(`${url}/rest/v1/${path}`, { ...init, headers: { ...headers, ...init.headers } });

  const courses = (await (await rest('courses?select=id&title=like.E2E%20*')).json()) as {
    id: string;
  }[];
  for (const { id } of courses) {
    for (const bucket of buckets) {
      // every object under the course's folder, at any depth
      const list = async (prefix: string): Promise<string[]> => {
        const res = await fetch(`${url}/storage/v1/object/list/${bucket}`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ prefix, limit: 1000 }),
        });
        const items = (await res.json()) as { name: string; id: string | null }[];
        const out: string[] = [];
        for (const item of items) {
          const path = `${prefix}/${item.name}`;
          if (item.id) out.push(path);
          else out.push(...(await list(path)));
        }
        return out;
      };
      const paths = await list(id);
      if (paths.length)
        await fetch(`${url}/storage/v1/object/${bucket}`, {
          method: 'DELETE',
          headers,
          body: JSON.stringify({ prefixes: paths }),
        });
    }
  }
  await rest('courses?title=like.E2E%20*', { method: 'DELETE' });
  await rest('chat_messages?body=like.E2E%20*', { method: 'DELETE' });

  const { users } = (await authAdmin('users?per_page=1000')) as {
    users: { id: string; email: string }[];
  };
  for (const user of users.filter((u) => /^e2e-[a-z0-9]+@studium\.test$/.test(u.email))) {
    await authAdmin(`users/${user.id}`, { method: 'DELETE' });
  }
}
