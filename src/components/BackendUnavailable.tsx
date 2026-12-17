import { ShieldAlert } from "lucide-react";

export default function BackendUnavailable({title,description}:{title:string;description:string}){
 return <section className="module-workspace"><div className="module-empty"><ShieldAlert size={22}/><h2>{title} is not connected yet</h2><p>{description}</p><p>The web client will not send requests to an unavailable endpoint or display placeholder business records.</p></div></section>;
}
