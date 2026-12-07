import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/suppliers/$id')({
  beforeLoad: () => { throw redirect({ to: '/my-contracts', replace: true, statusCode: 301 }); },
});
