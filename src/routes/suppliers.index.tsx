import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/suppliers/')({
  beforeLoad: () => { throw redirect({ to: '/my-contracts', replace: true, statusCode: 301 }); },
});
