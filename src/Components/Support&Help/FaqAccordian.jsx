import {useState} from 'react'
import arrow from '../../assets/arrow_down.png'
import "../../Pages/SupportHelp/FAQSection.css";
const FaqAccordian = ({title, content}) => {
    const [isOpen, setIsOpen] = useState(false);
    const styles = {
        accordion: {
          border: "3px solid #0090FF",
          borderRadius: "15px",
          margin: "6px 0px",
          overflow: "hidden",
          height: isOpen ? "auto" : "56px",
          background: "#fff",
          display: "flex",
          flexDirection: isOpen? 'column':'row',
          alignItems:'center',
        },
        header: {
          color: "#000",
          display: "flex",
          fontSize:'16px',
          justifyContent: "space-between",
          width: "100%",
          alignItems: "center",
          fontFamily:'plus jakarta sans',
          paddingLeft: "12px",
          paddingRight: "12px",
          cursor: "pointer",
          fontWeight: "700",
          transition: "background 0.3s ease",
          position: "relative",
        },
        headerHover: {
          background: "#fff",
        },
        icon: {
          transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
          transition: "transform 0.3s ease",
          transformOrigin: "20% 40%", 
          display: "flex",
          alignItems: "center",
        },
        content: {
          margin:0,
          paddingRight: "14px",
          paddingBottom:"15px",
          fontFamily:'plus jakarta sans',
          fontWeight:400,
          background: "#fff",
          color: "#333",
          fontSize: "14px",
          display: isOpen ? "block" : "none",
        },
        questionmark:{
          color: 'rgba(219, 92, 0, 1)'
        }
      };
    
  return (
    <div style={styles.accordion}>
    <div
      style={{ ...styles.header, ...(isOpen ? styles.headerHover : {}) }}
      onClick={() => setIsOpen(!isOpen)}
    >
      <h3 className='accTitleHead' style={{ color:'#000', marginTop:'10px' ,marginLeft:'40px', fontFamily:'plus jakarta sans', fontWeight:'700', fontStyle:'bold'}} >{title}<span style={styles.questionmark}>?</span></h3>
      <span style={styles.icon}>
        <img src={arrow} style={{marginRight:'19px'}} />
      </span>
    </div>
    <div style={styles.content}>
      <p style={{margin:0, marginLeft:'40px'}}>{content}</p>
      
      </div>
  </div>    
  )
}

export default FaqAccordian
