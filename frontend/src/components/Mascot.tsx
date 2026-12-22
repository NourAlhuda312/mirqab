export function Mascot({pose='03',size=50}:{pose?:string;size?:number}){
 return <span className={'mq-buddy pose-'+pose} aria-hidden="true" style={{width:size,height:size}}>
   <img src={'/mascot/'+pose+'.png'} alt="" width={size} height={size}/>
 </span>
}
