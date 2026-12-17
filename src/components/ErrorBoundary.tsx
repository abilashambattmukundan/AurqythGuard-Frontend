import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";

interface Props { children:ReactNode }
interface State { hasError:boolean }
export default class ErrorBoundary extends Component<Props,State>{
 state:State={hasError:false};
 static getDerivedStateFromError():State{return {hasError:true};}
 componentDidCatch(error:Error,info:ErrorInfo){console.error("AurqythGuard UI error",error,info.componentStack);}
 render(){
  if(this.state.hasError)return <main className="app-error"><div className="brand-mark">!</div><h1>Something interrupted this workspace.</h1><p>Your account data has not been changed by this display error.</p><button onClick={()=>this.setState({hasError:false})}>Try again</button></main>;
  return this.props.children;
 }
}
