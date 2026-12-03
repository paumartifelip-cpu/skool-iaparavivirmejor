export default function ComingSoon({ title }: { title: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-12 text-center">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-mute">Esta sección está en construcción.</p>
    </div>
  );
}
