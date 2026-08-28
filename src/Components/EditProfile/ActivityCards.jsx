import { useState } from 'react';
import './LeftSideBar.css';
import thumbsup from '../../assets/thumbsup.png'
import heart from '../../assets/heart.png'
import img from '../../assets/surgery.jpg';




const ActivityCards = () => {
  const [showMore, setShowMore] = useState(true);

  const text = "principles and a commitment to improving patient care, I specialize in creating innovative solutions that address real-world healthcare challenges. My experience includes research, prototyping, and collaborating with multidisciplinary teams to deliver impactful results.";
  const shortText = text.slice(0, 100); 

  return (
    <div className='activity-card'>
      <div className="post-status">
        <p>Meril Kervin</p>
        <p>Posted this 1d ago</p>
      </div>

      <div className="content-activity">
        <div className='content-stuff-activity'>
        <div className='activity-img'>
        <img src={img} alt=""  />
        </div>
        <div className='text'>
          {showMore ? text : shortText} 
        </div>
        </div>
       
          {text.length > 50 && (
            <span 
              className="show-more-activity" 
              onClick={() => setShowMore(!showMore)}
            >
              {showMore ? " show Less" : " ...show More"}
            </span>
          )}
      </div>

      <div className="card-footer">
         <div className='like'> 
                 <div className='thumbs-up'>
                   <img src={thumbsup} height={15} width={15} />
                   </div>
                 <div className='heart'>
                   <img src={heart} height={15} width={15} />
                   </div>
                   <p style={{marginLeft:'10px'}}>505</p>
               </div>
        <div className='comments'>
        <p>14 Comments</p>
        </div>
        
      </div>
      <hr style={{ backgroundColor: 'rgba(255, 255, 255, 0.5)', height: '1px', border: 'none' }}/>
    </div>
  );
};

export default ActivityCards;
