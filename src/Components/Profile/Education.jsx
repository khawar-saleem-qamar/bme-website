import './Education.css'
import img from '../../assets/placeholder_user.png'
import { FaAngleDoubleRight } from "react-icons/fa";
const education = [
    {
        img:img,
         place:'Mount Siniai Hospital',
        title: 'Software Developer',
        time:'Full time',
        duration: 'Jan 2020 - Present',
        location: 'London'
    },
    {
        img:img,
         place:'Mount Siniai Hospital',
        title: 'Software Developer',
        time:'Full time',
        duration: 'Jan 2020 - Present',
        location: 'London'
    }
]

const Education = () => {
  return (
      <div className="education-experience">
          <div className="education-experience-heading">
            <h3>Education<span className='semi'>:</span></h3>
          </div>
    
            <div className="education-experience-section">
                {education.map((exp, index) => (
                    <>
                    <div key={index} className="education-experience-list">
                        <div className="education-experience-img">
                            {/* <img src={exp.img} alt="" height={61} width={61} /> */}
                            <span>MSH</span>
                        </div>
                        <div className="education-experience-info">
                            <p style={{fontSize:13}}>{exp.place}</p>
                            <p>{exp.time}</p>
                            <p>{exp.duration}</p>
                            <p>{exp.location}</p>
                        </div>
                    </div>
                    <div style={{marginTop:10, marginBottom:20, fontSize:12}}>{exp.title}</div>
                    <hr style={{ backgroundColor: 'rgba(255, 255, 255, 0.5)', height: '1px', border: 'none' }}/>
                    </>
                ))}
            </div>
            
            <div className='show-all'>
                        <p>Show all Education</p>
                        <FaAngleDoubleRight className='more-button' />
                    </div>
        </div>
  )
}

export default Education
