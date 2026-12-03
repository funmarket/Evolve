import {Link} from 'react-router-dom';
import darkWordmark from './evolve-wordmark-dark.webp';
import lightWordmark from './evolve-wordmark-light.webp';
import './brand.css';

export function BrandLink() {
 return <Link className="wordmark" to="/" aria-label="EVOLVE">
  <img className="wordmark-dark" src={darkWordmark} alt="" width={620} height={80}/>
  <img className="wordmark-light" src={lightWordmark} alt="" width={620} height={80}/>
 </Link>;
}
