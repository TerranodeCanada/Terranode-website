import {post} from './request.mjs';

const button=document.querySelector('button');
const error=document.querySelector('[role=alert]');
if(new URLSearchParams(location.search).has('failed'))
  error.textContent='Sign-in was unsuccessful. Check your owner account and try again.';
button.onclick=async()=>{
  button.disabled=true;
  error.textContent='';
  try{
    const {url}=await post('/auth/start',{next:'/admin'});
    location.replace(url);
  }catch{
    error.textContent='Could not start sign-in. Please try again.';
    button.disabled=false;
  }
};
