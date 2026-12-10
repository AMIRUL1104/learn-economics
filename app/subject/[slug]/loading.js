import Spinner from "@/components/Spinner";

export default function SubjectLoading() {
  return <div className="grid min-h-[40vh] place-items-center"><Spinner label="Loading subject content" size={28} /></div>;
}
