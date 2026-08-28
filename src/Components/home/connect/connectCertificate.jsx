import "./connectCertificate.css";
import certificates1 from "../../../assets/certificate1.png";
import certificates2 from "../../../assets/certificate2.png";
import certificates3 from "../../../assets/certificates3.png";
import certificates4 from "../../../assets/certificates4.png";
import award1 from "../../../assets/award.png";
import award2 from "../../../assets/award2.png";
import award3 from "../../../assets/award1.png";

export default function ConnectCertificate(){
    return(
        <>
        <div className="connectCertificateMain">
            <div className="connectCertificateHeading">
                <p>
                Certificates <span>:</span>
                </p>
            </div>
            <div className="connectCertificates">
                <div className="connectCertificateBox">
                    <img src={certificates1} alt="" />
                    <div className="connectCertificateCont">
                        <p>
                        Steve Madres
                        </p>
                        <p>
                        Full-time
                        </p>
                        <p>
                        jan 2006 - May 2010
                        </p>
                        <p>
                        London
                        </p>
                    </div>
                </div>
                <div className="connectCertificateColLine"> </div>
                <div className="connectCertificateBox">
                    <img src={certificates2} alt="" />
                    <div className="connectCertificateCont">
                        <p>
                        Steve Madres
                        </p>
                        <p>
                        Full-time
                        </p>
                        <p>
                        jan 2010 - May 2014
                        </p>
                        <p>
                        Toronto
                        </p>
                    </div>
                </div>
                <div className="connectCertificateColLine"> </div>

                <div className="connectCertificateBox">
                    <img src={certificates3} alt="" />
                    <div className="connectCertificateCont">
                        <p>
                        Steve Madres
                        </p>
                        <p>
                        Full-time
                        </p>
                        <p>
                        Mar 2014 - May 2018
                        </p>
                        <p>
                        Tokyo
                        </p>
                    </div>
                </div>
               
            </div>
            <div className="connectCertificateHeading">
                <p>
                Awards & Achievements <span>:</span>
                </p>
            </div>
            <div className="connectCertificates">
                <div className="connectCertificateBox">
                    <img src={award1} alt="" />
                    <div className="connectCertificateCont">
                        <p>
                        Steve Madres
                        </p>
                        {/* <p>
                        Full-time
                        </p> */}
                        <p>
                        jan 2011 - May 2012
                        </p>
                        <p>
                        Los Angeles
                        </p>
                        {/* <p>
                        Long-term monitoring,Long-term monitoring
                        </p> */}
                    </div>
                </div>
                <div className="connectCertificateColLine"> </div>

                <div className="connectCertificateBox">
                    <img src={award2} alt="" />
                    <div className="connectCertificateCont">
                        <p>
                        Steve Madres
                        </p>
                        {/* <p>
                        Full-time
                        </p> */}
                        <p>
                        jan 2012 - May 2013
                        </p>
                        <p>
                        Singapore
                        </p>
                    </div>
                </div>
                <div className="connectCertificateColLine"> </div>

                <div className="connectCertificateBox">
                    <img src={award3} alt="" />
                    <div className="connectCertificateCont">
                        <p>
                        Steve Madres
                        </p>
                        {/* <p>
                        Full-time
                        </p> */}
                        <p>
                        Feb 2015 - Dec 2016
                        </p>
                        <p>
                        Paris
                        </p>
                    </div>
                </div>

                
            </div>
        </div>
        </>
    )
}