import { z } from 'zod';

// No compiled validators: zod would probe `new Function`, which the CSP (rightly) blocks.
z.config({ jitless: true });

export { z };
