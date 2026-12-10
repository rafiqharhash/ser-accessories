export function AnnouncementBar({ message }: { message?: string }) {
  if (!message) return null;

  return (
    <div className="bg-espresso px-4 py-2 text-center text-small font-medium text-canvas">
      {message}
    </div>
  );
}
