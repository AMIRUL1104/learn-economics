import Spinner from "@/components/admin/Spinner";

export default function AdminLoading() {
  return <div className="grid min-h-[50vh] place-items-center"><Spinner label="Loading admin section" size={28} /></div>;
}
