/** Keep the single current draft across tool unmounts, even if browser saving fails. */
export function createComposerSessionCache<T>(){
  const values=new Map<string,T>();
  return {
    persist(key:string,value:T,write:()=>void){
      values.set(key,value);
      try{write();return true}catch{return false}
    },
    read(key:string):T|undefined{return values.get(key)},
  };
}
