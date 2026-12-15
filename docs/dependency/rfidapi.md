# RFID Application Layer DLL Interface Documentation

**Version:** 1.0.2

## Version History

| Version | Change | Date | Author |
| --- | --- | --- | --- |
| 1.0.0 | Initial revision | 2022-06-24 | Hambobo |
| 1.0.1 | Added interface call flow chart, quick development reference code, and `SetDisconnectCallback` interface. | 2024-08-29 | Zhoupin |
| 1.0.2 | Added phase data type to `UHFGetTagData`. | 2024-10-22 | Zhoupin |

## Table of Contents

- [Version History](#version-history)
- [Introduction](#introduction)
- [Operating Environment](#operating-environment)
- [General Principles](#general-principles)
  - [Log Management](#log-management)
  - [Precautions for use](#precautions-for-use)
  - [Return results](#return-results)
- [Interface Description](#interface-description)
  - [Interface Call Flow](#interface-call-flow)
  - [Communication Interface](#communication-interface)
    - [TCPConnect](#tcpconnect)
    - [TCPDisconnect](#tcpdisconnect)
    - [UsbOpen](#usbopen)
    - [UsbClose](#usbclose)
    - [ComOpen](#comopen)
    - [ComOpenWithBaud](#comopenwithbaud)
    - [ClosePort](#closeport)
    - [LinkGetInfo](#linkgetinfo)
    - [LinkGetSelected](#linkgetselected)
    - [LinkSelect](#linkselect)
    - [LinkCloseAll](#linkcloseall)
    - [SendBytes](#sendbytes)
    - [RecvBytes](#recvbytes)
    - [SetDisconnectCallback](#setdisconnectcallback)
  - [UHF Interface](#uhf-interface)
- [Upgrading Equipment](#upgrading-equipment)
- [High frequency card interface](#high-frequency-card-interface)
- [Contact IC card interface](#contact-ic-card-interface)
- [Tools and Methods](#tools-and-methods)
- [Error Code Definition](#error-code-definition)
- [Quick Development Reference Code](#quick-development-reference-code)

## Introduction

This document is used to explain the use of the related functions of the UHF DLL library file (UHFAPI.dll). Through this DLL library, users can easily write their own windows applications, connect to applicable functional devices through USB, TCP or serial port, support one-to-many links, and view the working status of the currently connected devices through the connection status query interface.

## Operating Environment

Applicable operating system: Windows XP/7/8/10

Dependent dll files "hidapi.dll", "UHFAPI.dll"

If you need to call the interface in a static environment, you also need to add the files " UHFAPI.lib ", " UHFAPI.h ", and " HFReader.h ".

## General Principles


### `Log Management`

If you need to print debug logs, you can call SetLogLevel to enable different levels of debug information output.

If you need to save the detailed communication commands between the PC and the device, you can call SaveLogFile to save the transmission command file. The file is saved in the same directory as dll and named with date and time.


### `Precautions for use`

During the continuous inventory of tags, the reader does not respond to other operations. If you need to execute other commands, first call the stop inventory command, stop the continuous inventory of tags, and then call other operations.


### `Return results`

Return values less than 0 are all error codes

## Interface Description

### Interface Call Flow

![](data:image/png;base64...)

## Communication Interface


### `TCPConnect`

Interface Description: Use TCP to connect to the specified address port

```c
int TCPConnect( const char \* hostaddr, int hostport);
```

**Parameters:**

hostaddr [ in] : IP address

hostport [ in] : port number, 0~ 65535

**Return:** 0 - success, other failures refer to [the error code definition](#error-code-definition)

### `TCPDisconnect`

Interface Description: Disconnect TCP connection

```c
void TCPDisconnect();
```

Parameters: None


### `UsbOpen`

Interface Description: Use USB to open the device

```c
int UsbOpen();
```

Parameters: None

Return: 0 - success, other failures refer to [the error code](#error-code-definition) [definition](#error-code-definition)


### `UsbClose`

Interface Description: Turn off USB device

```c
void UsbClose();
```

Parameters: None

Returns: None


### `ComOpen`

Interface Description: Use the default baud rate of 11 5200 to open the serial port device

```c
int ComOpen( int port);
```

**Parameters:**

port [in]: The serial port number loaded by the serial port device, 0~N, such as: COM 8 serial port number is 8

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `ComOpenWithBaud`

Interface Description: Use custom baud rate to open the serial port device

```c
int ComOpenWithBaud( int port, int baudrate);
```

**Parameters:**

port [in]: The serial port number loaded by the serial port device, 0~N, such as: COM 8 serial port number is 8

baudrate [ in ] : baud rate, such as: 9 600 , 1 9200 , 3 8400 , 5 7600 , 1 15200 , 2 30400. ....

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `ClosePort`

Interface Description: Close the serial port

```c
int ClosePort ();
```

Parameters: None

Returns: None


### `LinkGetInfo`

Interface Description: Get the status information of all currently established connections

```c
int LinkGetInfo( char \*info, int len);
```

info [ out] : Receive connection status information, in Json format

l en[in] : Limit the maximum receiving length of info

Return: The effective length of info should be greater than 0. If it is less than or equal to 0, the acquisition fails.


### `LinkGetSelected`

Interface Description: Get the ID of the current active link

```c
int LinkGetSelected();
```

Parameters: None

Returns: the id of the current activity, which is greater than or including 0. For other failures, refer to [the error code definition.](#error-code-definition)


### `LinkSelect`

Interface Description: Select the link with the specified ID as the current active link

```c
int LinkSelect( int id);
```

**Parameters:**

id [in] : obtained using LinkGetInfo interface, 0~ 635535

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `LinkCloseAll`

Interface Description: Close all open connections

```c
void LinkCloseAll();
```

Parameters: None

Returns: None


### `SendBytes`

Interface Description: Send data to the currently connected device, and the data packet is encapsulated by the user

```c
int SendBytes( const unsigned char \*sendBytes, int sendLen);
```

**Parameters:**

sendBytes [ in] : pointer address of the sent data

sendLen[in] : the length of the sent data

Return: The length of the data that has been successfully sent, which should be greater than 0. If it is less than or equal to 0, it means that the data sending failed.


### `RecvBytes`

Interface description: Receive data from the currently connected device. The data format is not processed and is parsed by the user.

```c
int RecvBytes( unsigned char \* recvBytes , int recvLen );
```

**Parameters:**

recvBytes [out ] : pointer address of received data

recvLen [in] : Limit the maximum receiving length of recvBytes

Return: The length of the data that has been successfully sent, which should be greater than 0. If it is less than or equal to 0, it means that the data sending failed.


### `SetDisconnectCallback`

Interface Description: Disconnect callback interface

int SetDisconnectCallback (void ( \*callback )(int id )); Parameters:

callback [out ] : callback function interface for disconnection

id [ out ] : connection id (each connection will store a current connection id inside the API)

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)

## UHF Interface


### `UHFGetReaderVersion`

Interface Description: Get the hardware version number

```c
int UHFGetReaderVersion( unsigned char \*version);
```

**Parameters:**

version[ out ] : length (1 byte) + version number

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetSoftwareVersion`

Interface Description: Get the UHF module software version number

```c
int UHFGetSoftwareVersion( unsigned char \*version);
```

**Parameters:**

version[ out ] : length (1 byte) + version number

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetDeviceID`

Interface Description: Get the UHF module software version number

```c
int UHFGetDeviceID( unsigned int \*id);
```

**Parameters:**

id [ out ] : module id number, 3 2 bits

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetIp`

Interface Description: Set the local IP and port

```c
int UHFSetIp ( unsigned char \* ip , unsigned char \* port , unsigned char \*mask, unsigned char \*gate);
```

**Parameters:**

ip[ in] ：IP address, string, such as: "192.168.1.101"

port [in] : port number, represented by a string, such as "5084"

mask [in] ：mask, 4Bytes

gate [in] : Gateway, 4 Bytes

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetIp`

Interface Description: Read UHF host network information

```c
int UHFGetIp ( unsigned char \* ipbuf, unsigned char \*postbuf, unsigned char \*mask, unsigned char \*gate);
```

**Parameters:**

ip[out ] : IP address, string, such as: "192.168.1.101"

port [ out ] : port number, represented by a string, such as "5084"

mask [ out ] ：mask, 4Bytes

gate [ out ] : Gateway, 4 Bytes

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetDestIp`

Interface Description: Set the target address of the UHF device, which is used to actively forward the device inventory data to the target address using the UDP protocol

```c
int UHFSetDestIp ( unsigned char \* ip, unsigned char \* port );
```

**Parameters:**

ip[in ] : IP address, string, such as: "192.168.1.101"

port [ in ] : port number, represented by a string, such as "5084"

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetDestIp`

Interface Description: Get the target address actively output by the UHF device

```c
int UHFGetDestIp ( unsigned char \* ip, unsigned char \* port );
```

**Parameters:**

ip[out ] : IP address, string, such as: "192.168.1.101"

port [ out ] : port number, represented by a string, such as "5084"

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetPower`

Interface Description: Set the UHF antenna transmission power

```c
int UHFSetPower ( unsigned char save, unsigned char uPower);
```

**Parameters:**

save[in] : 1-save after power failure, 0-do not save after power failure

uPower[in] ：Power (DB)

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetAntennaPower`

Interface Description: Set the transmit and receive power of the UHF specified antenna

```c
int UHFSetAntennaPower ( unsigned char save, unsigned char num, unsigned char read\_power, unsigned char write\_power);
```

**Parameters:**

save[in] : 1-save after power failure, 0-do not save after power failure

num [ in] : Antenna number, ranging from 1 to N, where N is not greater than the total number of antennas on the current device

read\_power[in]: antenna receiving power (DB)

write\_power[in]: antenna transmission power (DB)

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetPower`

Interface Description: Get UHF antenna power

```c
int UHFGetPower ( unsigned char \*uPower);
```

**Parameters:**

uPower[out] : Antenna power (DB), 8 bits

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetAntennaPower`

Interface Description: Get the power of all UHF antennas

```c
int UHFGetAntennaPower ( unsigned char \* pPowerInfo , unsigned short \*nBytesReturned);
```

**Parameters:**

pPowerInfo [in] : Power configuration information of each antenna. The data format is {[antenna number (1 Byte) + read power (1 Byte) + write power (1 Byte) ], .... } . The length is 3\*N , where N is the number of antennas.

nBytesReturned[in] : Length of power information, unit: Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetJumpFrequency`

Interface Description: Set the fixed frequency mode

```c
int UHFSetJumpFrequency( unsigned char nums, unsigned int \* frequencies );
```

**Parameters:**

nums[in] : number of fixed frequencies (currently only one frequency point is supported)

frequencies [in] : frequency array, unit: KHz, such as: {920125,921250...... }

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetJumpFrequency`

Interface Description: Get the current fixed frequency status and fixed frequency table

```c
int UHFGetJumpFrequency( unsigned int \* frequencies );
```

**Parameters:**

Freqbuf[out] : frequencies[ 0] - the number of fixed frequencies, frequencies [1~N] frequency point array, such as: { 2 , 920125 , 921250 }

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetGen2`

Interface Description: Set Gen 2 parameters

```c
int UHFSetGen2 (unsigned char Target,unsigned char Action, unsigned char T,unsigned char Q, unsigned char StartQ,unsigned char MinQ, unsigned char MaxQ,unsigned char D,unsigned char C,unsigned char P, unsigned char Sel,unsigned char Session,unsigned char G,unsigned char LF);
```

**Parameters:**

Target[in]：select 命令的 Target 参数，0-S0、1-S1、2-S2、3-S3、4-SL

Action[in]：select 命令的 Action 参数

|  |  |  |
| --- | --- | --- |
|  | Matching | Non-Matching |
| 0 | assert SL or inventoried →A | de-assert SL or inventoried → B |
| 1 | assert SL or inventoried → A | do nothing |
| 2 | do nothing | de-assert SL or inventoried → B |
| 3 | negate SL or (A → B, B → A) | do nothing |
| 4 | de-assert SL or inventoried → B | de-assert SL or inventoried → A |
| 5 | de-assert SL or inventoried → B | do nothing |
| 6 | do nothing | de-assert SL or inventoried → A |
| 7 | do nothing | negate SL or (A → B, B → A) |

T[in]: Truncate parameter of select command , 0- Disable truncation, 1- Enable truncation

Q [in] : 0-fixed Q algorithm, 1-dynamic Q algorithm

startQ [in] ：0~15

MinQ [in] ：0~15

MaxQ [in] ：0~15

D [in] : DR parameter of query command, 0-84 , 1-64 /3

C [in] : M parameter of query command, 0- FM0, 1- Miller2, 2- Miller4, 3- Miller8

P [in] : TRext parameter of query command, 0- No pilot, 1- USe pilot

Sel [in] : sel parameter of query command, 0-ALL, 1-ALL, 2-~SL, 3-SL

Session [in] : session parameter of the query command, 0-S0, 1 -S1 , 2-S2, 3-S3

G [in] : Target parameter of the query command, 0-A, 1-B

LF [in] : Link Frequency settings: 0-40KHz, 1-160KHz, 2-200KHz, 3-250KHz, 4-300KHz, 5-320KHz, 6-400KHz, 7-640KHz

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetGen2`

Interface Description: Get the current Gen 2 parameter settings

```c
int UHFGetGen2 (unsigned char \*Target, unsigned char \*Action,unsigned char \*T,unsigned char \*Q, unsigned char \*StartQ,unsigned char \*MinQ, unsigned char \*MaxQ,unsigned char \*D, unsigned char \*Coding,unsigned char \*P, unsigned char \*Sel,unsigned char \*Session,unsigned char \*G,unsigned char \*LF);
```

**Parameters:**

Target[ out ] : Target parameter of the select command, 0-S0, 1-S1, 2-S2, 3-S3, 4-SL

Action[ out ] : Action parameter of the select command

|  |  |  |
| --- | --- | --- |
|  | Matching | Non-Matching |
| 0 | assert SL or inventoried →A | de-assert SL or inventoried → B |
| 1 | assert SL or inventoried → A | do nothing |
| 2 | do nothing | de-assert SL or inventoried → B |
| 3 | negate SL or (A → B, B → A) | do nothing |
| 4 | de-assert SL or inventoried → B | de-assert SL or inventoried → A |
| 5 | de-assert SL or inventoried → B | do nothing |
| 6 | do nothing | de-assert SL or inventoried → A |
| 7 | do nothing | negate SL or (A → B, B → A) |

T[ out ]: Truncate parameter of the select command , 0- Disable truncation, 1- Enable truncation

Q [ out ] : 0-fixed Q algorithm, 1-dynamic Q algorithm

startQ [ out ] ：0~15

MinQ [ out ] ：0~15

MaxQ [ out ] ：0~15

D [ out ] : DR parameter of the query command, 0-84 , 1-64 /3

C [ out ] : M parameter of query command, 0- FM0, 1- Miller2, 2- Miller4, 3- Miller8

P [ out ] : TRext parameter of query command, 0- No pilot, 1- USe pilot

Sel [ out ] : sel parameter of query command, 0-ALL, 1-ALL, 2-~SL, 3-SL

Session [ out ] : session parameter of the query command, 0-S0, 1 -S1 , 2-S2, 3-S3

G [ out ] : Target parameter of the query command, 0-A, 1-B

LF [ out ] : Link Frequency settings: 0-40KHz, 1-160KHz, 2-200KHz, 3-250KHz, 4-300KHz, 5-320KHz, 6-400KHz, 7-640KHz

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetCW`

Interface Description: Continuous carrier setting

```c
int UHFSetCW( unsigned char enable );
```

**Parameters:**

enable [ in ] ：0-disable, 1-enable

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetCW`

Interface Description: Get continuous carrier settings

```c
int UHFGetCW( unsigned char \* enable );
```

**Parameters:**

enable [out] : 0-disable, 1-enable

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetANT`

Interface Description: Antenna switch settings

```c
int UHFSetANT( unsigned char save, unsigned char \*status);
```

**Parameters:**

save [ in] : 0-do not save after power failure, 1-save after power failure

status[in] : 2Bytes, 16 bits , high byte first, bit[0~ 15] corresponds to antenna number 1~ 16 , 0-disabled, 1 -enabled

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetANT`

Interface Description: Get the antenna opening status

```c
int UHFGetANT( unsigned char \*status);
```

**Parameters:**

status [ out ] : 2Bytes, 16 bits , high byte first, bit [0~ 15] corresponds to antenna number 1~ 16 , 0-disabled, 1 -enabled

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetRegion`

Interface Description: Frequency band area settings

```c
int UHFSetRegion( unsigned char save, unsigned char region);
```

**Parameters:**

save[in] : 0-do not save after power failure, 1-save after power failure

region[in]: frequency band region, 0x01- China 1 , 0x02 -China 2 , 0x04 -Europe, 0x08 -USA , 0x16 -Korea , 0x32 -Japan

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetRegion`

Interface Description: Get frequency band area

```c
int UHFGetRegion( unsigned char \*region);
```

**Parameters:**

region [ out] : frequency band region, 1 Byte, 0x01- China 1 , 0x02 -China 2 , 0x04 -Europe , 0x08 -USA , 0x16 -Korea , 0x32 -Japan

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetTemperature`

Interface Description: Get the temperature of the UHF module

```c
int UHFGetTemperature( unsigned int \*temperature);
```

**Parameters:**

temperature [ out] : Fahrenheit temperature, 3 2 bits

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetBeep`

Interface Description: Set the working mode of the UHF device buzzer

```c
int UHFSetBeep( unsigned char mode);
```

**Parameters:**

mode[in] : buzzer switch, 0-off, 1-on

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetBeep`

Interface Description: Get the working mode of the UHF device buzzer

```c
int UHFGetBeep( unsigned char \* mode);
```

**Parameters:**

mode[ out ] ：1 Byte, buzzer switch, 0-off, 1-on

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetIOControl`

Interface Description: Relay and IO Control Output Settings

```c
int UHFSetIOControl( unsigned char output1, unsigned char output2 , unsigned char outStatus);
```

**Parameters:**

output1 [ in] : GPO 0 status, 0- low level, 1- high level

output2[in] : GPO 1 status, 0- low level, 1- high level

outStatus[in] : 0-open, 1-closed

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetIOControl`

Interface Description: Get the relay and IO control output status

```c
int UHFGetIOControl ( unsigned char \*statusData);
```

**Parameters:**

statusData [out ] : statusData[0], GPO 0 status, 0- low level, 1 high level, statusData [ 1] , GPO 1 status, 0- low level, 1 high level

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetWorkMode`

Interface Description: Set the UHF working mode

```c
int UHFSetWorkMode ( unsigned char mode);
```

**Parameters:**

mode [in] : working mode, 0 - command mode, 1 - automatic working mode, 2 - trigger working mode

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetWorkMode`

Interface Description: Get the UHF working mode

```c
int UHFGetWorkMode( unsigned char \* mode);
```

**Parameters:**

mode [ out ] : working mode, 1 Byte, 0 - command mode, 1 - automatic working mode, 2 - trigger working mode

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetWorkModePara`

Interface Description: Set the UHF device trigger working mode

```c
int UHFSetWorkModePara( unsigned char \* para m );
```

**Parameters:**

param [in] : param[ 0]- IO trigger, 0x00 means trigger input 1, 0x01 means trigger input 2,

param[ 1~2] : Trigger working time, high byte first, unit - 10 milliseconds

param [3~4] : Trigger time interval, high byte first, unit - 10 milliseconds, the minimum time interval from the last trigger

param [5] : Label output mode, 0x 00 - serial port output, 0x 01 - UDP output

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetWorkModePara`

Interface Description: Get the trigger working mode of the UHF device

```c
int UHFGetWorkModePara( unsigned char \* para);
```

**Parameters:**

param [ out ] : param[ 0] - IO trigger, 0x 00 means trigger input 1, 0x 01 means trigger input 2,

param[ 1~2] : Trigger working time, high byte first, unit - 10 milliseconds

param [3~4] : Trigger time interval, high byte first, unit - 10 milliseconds, the minimum time interval from the last trigger

param [5] : Label output mode, 0x 00 - serial port output, 0x 01 - UDP output

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetRFLink`

Interface Description: Set the recommended RF link combination

```c
int UHFSetRFLink ( unsigned char save, unsigned char mode);
```

**Parameters:**

save [ in] ：save, 0-do not save when power off, 1-save when power off

mode [ in] : 0 - DSB\_ASK/FM0/40KHZ , 1 - PR\_ASK/Miller4/250KHZ , 2 - PR\_ASK/Miller4/300KHZ , 3 - DSB\_ASK/FM0/400KHZ

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetRFLink`

Interface Description: Get the recommended RF link combination status

```c
int UHFGetRFLink ( unsigned char \* mode );
```

**Parameters:**

mode [out ] : 1Byte, 0 - DSB\_ASK/FM0/40KHZ , 1 - PR\_ASK/Miller4/250KHZ , 2 - PR\_ASK/Miller4/300KHZ , 3 - DSB\_ASK/FM0/400KHZ

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetFastID`

Set FastID

```c
int UHFSetFastID( unsigned char enable );
```

**Parameters:**

enable [in] : 0-disable, 1-enable

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetFastID`

Interface Description: Get FastID switch status

```c
int UHFGetFastID( unsigned char \* enable );
```

**Parameters:**

enable [ out ] ：1 Byte, 0-disable, 1-enable

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetTagfocus`

Interface Description: Set Tag Focus switch

```c
int UHFSetTagfocus( unsigned char enable );
```

**Parameters:**

enable [ in ] ： 0-disable, 1-enable

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetTagfocus`

Interface Description: Get Tag Focus Switch Status

```c
int UHFGetTagfocus ( unsigned char \*enable );
```

Interface Description: Set Tag Focus switch

enable [ out ] ：1 Byte, 0-disable, 1-enable

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetSoftReset`

Interface Description: Reset UHF module

```c
int UHFSetSoftReset( void );
```

Parameters: None

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetFilter`

Interface Description: Set tag filtering configuration

```c
int UHFSetFilter( unsigned char save, unsigned char bank, unsigned int start A ddr, unsigned int data L en, unsigned char \* filterBuf );
```

**Parameters:**

save [ in] : 0 - do not save when power is off, 1: - save when power is off

bank [ in] : data area, 1 -EPC, 2 -TID, 3 -User area

start A ddr [ in] : starting address, unit - bit

data L en [ in] : filter data length, unit - bit

filterBuf[ in] : filter tag data, the length of the byte data (byte count \* 8 ) is not less than dataLen

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetEPCTIDMode`

Interface Description: Set the format of the acquired data

```c
int UHFSetEPCTIDMode( unsigned char save, unsigned char mode);
```

**Parameters:**

save [ in] : 0-do not save after power failure, 1-save after power failure

mode [ in] ：0-output EPC, 1-output EPC+TID, 2-output EPC+TID+USER

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetEPCTIDMode`

Interface Description: Get label output format

```c
int UHFGetEPCTIDMode( unsigned char \*mode);
```

**Parameters:**

mode [out] : 1 Byte, 0-output EPC, 1-output EPC+TID, 2-output EPC+TID+USER

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetEPCTIDUSERMode`

Interface Description: Get label output format

```c
int UHFSetEPCTIDUSERMode( unsigned char save, unsigned char mode , unsigned char userAddr , unsigned char userLen );
```

**Parameters:**

save [ in] : 0-do not save after power failure, 1-save after power failure

mode [ in] ：0-output EPC, 1-output EPC+TID, 2-output EPC+TID+USER

userAddr[ in] : The starting address of the User area, unit - word (1 6 bits)

userLen[ in] : length of the user data to be read, unit - word (1 6 bits)

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetEPCTIDUSERMode`

Interface Description:

```c
int UHFGetEPCTIDUSERMode( unsigned char rev1, unsigned char rev2, unsigned char \* mode);
```

**Parameters:**

rev1 [ in] : retain data, pass in 0

rev2 [ in] : retain data, pass in 0

mode [ out] ：3Bytes，mode[ 0]， 0-output EPC，1-output EPC+TID，2-output EPC+TID+USER ，mode[1] ，starting address of User area，unit-word (1 6 bits), mode[2]， length of read User data，unit-word (1 6 bits)

Return: 3 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFSetDefaultMode`

Interface Description: UHF module restores factory settings

```c
int UHFSetDefaultMode();
```

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFInventorySingle`

Interface Description: Single read tag

```c
int UHFInventorySingle ( unsigned char \* rLen , unsigned char \* rData );
```

**Parameters:**

rLen [out] : 1 Byte, length of tag data

rData [out] : Tag data, length is rLen[ 0]

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFInventory`

Interface Description: Open the inventory tag.

```c
int UHFInventory();
```

Parameters: None

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFInventoryById`

Interface Description: Enable device inventory for the specified link ID

```c
int UHFInventoryById( int id);
```

Parameters: id[ in]: link id, 0~ 65535

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFInventoryTempTag`

Interface Description: Temperature label counting ( Calibration Data+ Sensor Code+ On-Chip RSSI+ Tempe Code )

```c
int UHFInventoryTempTag ( unsigned char antNum, unsigned char \*powerValue);
```

**Parameters:**

antNum[in] ：antenna number

powerValue[in] : power value, 2Bytes, high byte first, unit: dBm

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFInventoryTempTag2`

Interface Description: Temperature Tag Inventory ( On-Chip RSSI + Tempe Code )

```c
int UHFInventoryTempTag2 ( unsigned char antNum, unsigned char \*powerValue);
```

**Parameters:**

antNum[in] ：antenna number

powerValue[in] : power value, 2Bytes, high byte first, unit: dBm

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFStopGet`

Interface Description: Stop counting tags

```c
int UHFStopGet();
```

Parameters: None

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFStopById`

Interface Description: Stop the device inventory of the specified link ID

```c
int UHFStopById( int id);
```

Parameters: id[ in]: link id, 0~ 65535

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFGetTagData`

Interface Description: Get the data of continuous inventory tags

```c
int UHFGetTagData( unsigned char \*tdata, int recvlen);
```

**Parameters:**

tdata[out] : tag data, length is a positive return value

recvlen[in] : Maximum length of data that can be received

Return: If it is greater than 0, it is the length of tdata . 0 means no data. For other failures, refer to [the definition of error codes.](#error-code-definition)

If there is data, the data rules are as follows:

Type(1byte)+Content Length(1byte)+ Content (N bytes)....Type(1byte)+...

public const byte Type\_INVALID = 0;

public const byte Type\_CONNECT\_ID = 1;

public const byte Type\_CONNECT\_IP = 2;

public const byte Type\_UHF\_PC = 3;

public const byte Type\_UHF\_RSSI = 4;

public const byte Type\_UHF\_ANTENNA = 5;

public const byte Type\_UHF\_EPC = 6;

public const byte Type\_UHF\_TID = 7;

public const byte Type\_UHF\_USER = 8;

public const byte Type\_UHF\_RESERVE = 9;

public const byte Type\_BARCODE = 10;

public const byte Type\_UHF\_SENSOR = 11;

public const byte Type\_INPUT = 12;

public const byte Type\_KEY\_CODE = 13;

public const byte Type\_UHF\_PHASE = 14;


### `UHF_ GetReceived _EX`

Interface Description: Get the data of continuous inventory tags

```c
int UHF\_GetReceived\_EX( int \* rLen , unsigned char \* rData );
```

rLen: tag data length

rData: tag data, length is rLen[ 0]

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)

Remark:

EPC Mode

rData = 1 byte (PC+EPC length) + PC data + EPC data + 1 byte TID length + 2 bytes RSSI + 1 byte antenna

EPC+TID mode

rData = 1 byte (PC+EPC length) + PC data + EPC data + 1 byte TID length + 12 bytes Tid data + 2 bytes RSSI + 1 byte antenna

EPC+TID+USER mode

rData = 1 byte (PC+EPC length) + PC data + EPC data + 1 byte TID+USER length + 12 bytes Tid data + User data + 2 bytes RSSI + 1 byte antenna


### `UHF_ GetTempTagReceived`

Interface description: Get the data of the inventory temperature tag

```c
int UHF\_GetTempTagReceived( int \* tLen , unsigned char \* t Data);
```

**Parameters:**

tLen [out] : The length of the obtained tag data

t Data[out] : Acquired tag data ( Calibration Data+ Sensor Code+ On-Chip RSSI+ Tempe Code )

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHF_GetTempTagReceived2`

Interface Description: Get the data of the temperature tag ( On-Chip RSSI + Tempe Code )

```c
int UHF\_GetTempTagReceived2( int \* tLen , unsigned char \* t Data);
```

**Parameters:**

tLen [out] : The length of the obtained tag data

t Data[out] ：acquired tag data

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFAuthenticate`

Interface Description: Verify Tag

```c
int UHFAuthenticate (unsigned long password, unsigned char filterBank, unsigned short filterAddr, unsigned char \* filterData, unsigned short filterLen, unsigned char keyID, unsigned short tLen, unsigned char \*tData, unsigned short \*recvLen, unsigned char \*recvData);
```

**Parameters:**

password[in] : 32 bits verification password

filterBank [in] : Filtered data area, 1 -EPC, 2 -TID, 3 -User area

filter A ddr[in] : filter tag data length, unit - bit

filterLen [in] : Length of filtered data, unit - bit

filterData[in] : Filtered data

keyID : KeyID used for Authenticate command, default is 0x 00

tLen : IChallenge\_TAM1 data length, default is 1 0

tData : Data of IChallenge\_TAM1

recvLen : Output data length, unit - Byte

recvData : output data, length is recvLen

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFAuthenticateCommon​​`

Interface Description: Verification tag for Impinj M775

```c
int UHFAuthenticateCommon (unsigned long password, unsigned char filterBank, unsigned short filterAddr, unsigned char \* filterData, unsigned short filterLen, unsigned char keyID, unsigned short tLen, unsigned char \*tData, unsigned short \*recvLen, unsigned char \*recvData);
```

**Parameters:**

password[in] : 32 bits verification password

filterBank [in] : Filtered data area, 1 -EPC, 2 -TID, 3 -User area

filter A ddr[in] : filter tag data length, unit - bit

filterLen [in] : Length of filtered data, unit - bit

filterData[in] : Filtered data

keyID : KeyID used for Authenticate command, default is 0x 00

tLen : IChallenge\_TAM1 data length, default is 1 0

tData : Data of IChallenge\_TAM1

recvLen : Output data length, unit - Byte

recvData : output data, length is recvLen, Challenge (6Bytes) + Tag Shorted TID (8 Bytes) + Tag Response (8 Bytes)

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFReadData`

Interface Description: Read tag data area

```c
UHFReadData (unsigned char\* uAccessPwd, unsigned char filterBank,unsigned int filterAddr, unsigned int filterLen, unsigned char \*filterData, unsigned char bank,unsigned int addr, unsigned int readLen, unsigned char\* readData, unsigned int\* nByesReturned);
```

**Parameters:**

uAccessPwd[in] : Tag access password: 4Bytes, high byte first

filterBank [in] : Filtered data area, 1 -EPC, 2 -TID, 3 -User area

filter A ddr[in] : filter tag data length, unit - bit

filterLen [in] : Length of filtered data, unit - bit

filterData[in] : Filtered data

bank[in] : data area to be read, 1 -EPC, 2 -TID, 3 -User area

addr[in] : starting address to read, unit - word (1 6 bits)

readLen[in] : length of the data read

readData[out] : returned data

nByesReturned[out] : Length of returned data, in bytes

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFGetCalibrationData`

Interface Description: Read Calibration data

```c
int UHFGetCalibrationData ( unsigned char \*epc, unsigned char antNum, unsigned char \*powerValue, unsigned char \* c\_data );
```

**Parameters:**

epc ：EPC number, 1 6 Bytes

antNum: antenna number

powerValue: power value, 2Bytes, high byte first, unit - dBm

c\_data: Calibration Data , 8Bytes

Return: 8 (bytes) - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFGetCalibrationDataEX`

Interface Description: Read Calibration data. Different from the above method, you can pass in function words.

```c
int UHFGetCalibrationDataEX ( unsigned char mode, unsigned char \*epc, unsigned char antNum, unsigned char \*powerValue, unsigned char \*data );
```

**Parameters:**

mode[in] : Function word (determined by the label )

epc[in] ：EPC number, 1 6 Bytes

antNum [in] ：antenna number

powerValue [in] : power value, 2Bytes, high byte first, unit - dBm

c\_data [out] : Calibration Data , 8Bytes

Return: 8 (bytes) - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFGetSensorCode`

Interface Description: Read Sensor code

```c
int UHFGetSensorCode ( unsigned char \*epc, unsigned char antNum, unsigned char \*powerValue, unsigned char \* sensorCode);
```

**Parameters:**

epc[in] ：EPC number, 1 6 Bytes

antNum [in] ：antenna number

powerValue [in] : power value, 2Bytes, high byte first, unit - dBm

sensorCode [ out] : sensor code , 2 Bytes

Return: sensor code length, should be 2 , for other failures refer to [error code definition](#error-code-definition)


### `UHFGetOnChipRSSI`

Interface Description: Read On-Chip RSSI

```c
int UHFGetOnChipRSSI ( unsigned char \*epc, unsigned char antNum, unsigned char \*powerValue, unsigned char \* rssi );
```

**Parameters:**

epc[in] ：EPC number, 1 6 Bytes

antNum [in] ：antenna number

powerValue [in] : power value, 2Bytes, high byte first, unit - dBm

rssi[ out] ：On-Chip RSSI, 2 Bytes

Back: On-Chip RSSI Length, should be 2 , for other failures refer to [the error code definition](#error-code-definition)


### `UHFGetTempertureCode`

Interface Description: Read Temperature Code

```c
int UHFGetTempertureCode ( unsigned char \*epc, unsigned char antNum, unsigned char \*powerValue, unsigned char \* code );
```

**Parameters:**

epc[in] ：EPC number, 1 6 Bytes

antNum [in] ：antenna number

powerValue [in] : power value, 2Bytes, high byte first, unit - dBm

code [ out] ：Temperature Code, 2 Bytes

Return: Temperature Code Length, should be 2 , for other failures refer to [the error code definition](#error-code-definition)


### `UHFGetOnChipRSSIAndTempCode`

Interface Description: Read On -Chip RSSI and Temperature Code

```c
int UHFGetOnChipRSSIAndTempCode ( unsigned char \*epc, unsigned char antNum, unsigned char \*powerValue, unsigned char \* rssiCode );
```

**Parameters:**

epc[in] ：EPC number, 1 6 Bytes

antNum [in] ：antenna number

powerValue [in] : power value, 2Bytes, high byte first, unit - dBm

rssiCode[ out] :On -Chip RSSI + Temperature Code, 2 Bytes

Return: RSSI +Code Length, should be 4 , for other failures refer to [the error code definition](#error-code-definition)


### `UHFWriteData`

Interface Description: Write data to the specified area of the tag

```c
int UHFWriteData (unsigned char\* uAccessPwd, unsigned char filterBank,unsigned int filterAddr, unsigned int filterLen, unsigned char \*filterData, unsigned char bank,unsigned int addr, unsigned char writeLen,unsigned char \*writeData);
```

**Parameters:**

uAccessPwd[in] : Tag access password: 4Bytes, high byte first

filterBank [in] : Filtered data area, 1 -EPC, 2 -TID, 3 -User area

filter A ddr[in] : filter tag data length, unit - bit

filterLen [in] : Length of filtered data, unit - bit

filterData[in] : Filtered data

bank[in] : data area to be written, 1 -EPC, 2 -TID, 3 -User area

addr[in] : starting address to be written, unit - word (1 6 bits)

write Len[in] : length of data to be written

writeData [ in ] : data to be written

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFWriteCalibrationData`

Interface Description: Write Calibration data

```c
int UHFWriteCalibrationData ( unsigned char \*epc, unsigned char antNum, unsigned char \*powerValue, unsigned char \* c\_ data );
```

**Parameters:**

epc[in] ：EPC number, 1 6 Bytes

antNum [in] ：antenna number

powerValue [in] : power value, 2Bytes, high byte first, unit - dBm

c\_data [in] : Calibration Data , 8Bytes

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFLockTag`

Interface Description: LOCK label

```c
bool UHFLockTag( unsigned char \* uAccessPwd, unsigned char filterBank, unsigned int filterAddr , unsigned int filterLen, unsigned char \*filterData, unsigned char \*lockbuf);
```

**Parameters:**

uAccessPwd[in] : Tag access password: 4Bytes, high byte first

filterBank [in] : Filtered data area, 1 -EPC, 2 -TID, 3 -User area

filter A ddr[in] : filter tag data length, unit - bit

filterLen [in] : Length of filtered data, unit - bit

filterData[in] : Filtered data

lock Config[in] : 3 Bytes, high byte first, 0~ 9 bits are Action bits, 10 ~ 19 bits are Mask bits

Return: true - success, otherwise refer to [the error code definition for failure](#error-code-definition)


### `UHFGBTagLock`

接口说明：LOCK国军标标签

```c
int UHFGBTagLock(unsigned char\* uAccessPwd, unsigned char filterBank,unsigned int filterAddr, unsigned int filterLen, unsigned char \*filterData, unsigned char memory, unsigned char config, unsigned char action);
```

**Parameters:**

uAccessPwd[in] : Tag access password: 4Bytes, high byte first

filterBank [in] : Filtered data area, 1 -EPC, 2 -TID, 3 -User area

filter A ddr[in] : filter tag data length, unit - bit

filterLen [in] : Length of filtered data, unit - bit

filterData[in] : Filtered data

memory [ in] : 0x00 - label information area , 0x10 - encoding area , 0x20 - security area ,

0x3x - User Area 0x30 ~ 0x3F - User area number 0 ~ 15

config [ in] : 0- indicates configuration storage area attributes , 1- indicates configuration security mode

action [ in] : used to configure storage area attributes or security mode, as follows:

Configuration storage area attributes: 0x00 - readable and writable , 0x01 - readable but not writable , 0x02 - neither readable nor writable , 0x03 - neither readable nor writable

Configure security mode: 0x00 - reserved , 0x01 - no authentication required , 0x02 - authentication required , no secure communication required , 0x03 - authentication required, secure communication required

Return: true - success, otherwise refer to [the error code definition for failure](#error-code-definition)


### `UHFKillTag`

Interface Description: Kill Tag

```c
int UHFKillTag( unsigned char \* uAccessPwd, unsigned char filterBank, unsigned int filterAddr, unsigned int filterLen, unsigned char \*filterData);
```

**Parameters:**

uAccessPwd[in] : Tag access password: 4Bytes, high byte first

filterBank [in] : Filtered data area, 1 -EPC, 2 -TID, 3 -User area

filter A ddr[in] : filter tag data length, unit - bit

filterLen [in] : Length of filtered data, unit - bit

filterData[in] : Filtered data

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFBlockWriteData`

Interface Description: Write tags in blocks

```c
int UHFBlockWriteData (unsigned char\* uAccessPwd, unsigned char filterBank,unsigned int filterStartaddr, unsigned int filterLen, unsigned char \*filterData, unsigned char bank,unsigned int addr, unsigned int writeLen,unsigned char \* writeData);
```

**Parameters:**

uAccessPwd[in] : Tag access password: 4Bytes, high byte first

filterBank [in] : Filtered data area, 1 -EPC, 2 -TID, 3 -User area

filter A ddr[in] : filter tag data length, unit - bit

filterLen [in] : Length of filtered data, unit - bit

filterData[in] : Filtered data

bank[in] : data area to be written, 1 -EPC, 2 -TID, 3 -User area

addr[in] : starting address to be written, unit - word (1 6 bits)

writeLen [in] : length of data to be written

writeData [ in ] : data to be written

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFSetQT`

Interface Description: Set QT command parameters

```c
int UHFSetQT ( unsigned char \* uAccessPwd, unsigned char filterBank, unsigned int filterAddr, unsigned int filterLen , unsigned char \*filterData, unsigned char QTData);
```

**Parameters:**

uAccessPwd[in] : Tag access password: 4Bytes, high byte first

filterBank [in] : Filtered data area, 1 -EPC, 2 -TID, 3 -User area

filter A ddr[in] : filter tag data length, unit - bit

filterLen [in] : Length of filtered data, unit - bit

filterData[in] : Filtered data

QTData [ in] : Bit 0 indicates close range control, 0-disabled, 1-enabled, bit 1 is 0 to enable private memory map, bit 1 is 1 to enable public memory map, other bits reserved

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFGetQT`

Interface Description: Get QT parameters

```c
int UHFGetQT ( unsigned char \* uAccessPwd, unsigned char filterBank, unsigned int filterAddr, unsigned int filterLen , unsigned char \*filterData, unsigned char \*QTData);
```

**Parameters:**

uAccessPwd[in] : Tag access password: 4Bytes, high byte first

filterBank [in] : Filtered data area, 1 -EPC, 2 -TID, 3 -User area

filter A ddr[in] : filter tag data length, unit - bit

filterLen [in] : Length of filtered data, unit - bit

filterData[in] : Filtered data

QTData [out ] : 1 Byte, bit 0 indicates close range control, 0-disabled, 1-enabled, bit 1 is 0 to enable private memory map, bit 1 is 1 to enable public memory map, other bits reserved

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFReadQT`

Interface description: QT read tag operation

```c
int UHFReadQT(unsigned char\* uAccessPwd, unsigned char filterBank,unsigned int filterAddr, unsigned int filterLen, unsigned char \*filterData, unsigned char QTData,unsigned char bank,unsigned int addr, unsigned char readLen, unsigned char \*readData,unsigned char \*nBytesReturned);
```

**Parameters:**

uAccessPwd[in] : Tag access password: 4Bytes, high byte first

filterBank [in] : Filtered data area, 1 -EPC, 2 -TID, 3 -User area

filter A ddr[in] : filter tag data length, unit - bit

filterLen [in] : Length of filtered data, unit - bit

filterData[in] : Filtered data

QTData[in] : bit 0 , 0-no close range control, 1-enable close range control, other bits reserved

bank[in] : data area to be read, 1 -EPC, 2 -TID, 3 -User area

addr[in] : starting address to read, unit - word (1 6 bits)

readLen[in] : length of the data read

readData[out] : returned data

nByesReturned[out] : Length of returned data, in bytes

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFWriteQT`

Interface Description: QT tag write operation

```c
int UHFWriteQT(unsigned char\* uAccessPwd, unsigned char filterBank,unsigned int filterAddr, unsigned int filterLen, unsigned char \*filterData, unsigned char QTData,unsigned char bank,unsigned int addr, unsigned char writeLen,unsigned char \*writeData);
```

**Parameters:**

uAccessPwd[in] : Tag access password: 4Bytes, high byte first

filterBank [in] : Filtered data area, 1 -EPC, 2 -TID, 3 -User area

filter A ddr[in] : filter tag data length, unit - bit

filterLen [in] : Length of filtered data, unit - bit

filterData[in] : Filtered data

QTData[in] : bit 0 , 0-no close range control, 1-enable close range control, other bits reserved

bank[in] : data area to be written, 1 -EPC, 2 -TID, 3 -User area

addr[in] : starting address to be written, unit - word (1 6 bits)

writeLen [in] : length of data to be written

writeData [ in ] : data to be written

Return: 0 - success, otherwise refer to [the error code definition for failure](#error-code-definition)


### `UHFBlockPermalock`

Interface Description: Permanent lock tag

```c
int UHFBlockPermalock(unsigned char\* uAccessPwd, unsigned char filterBank,unsigned int filterAddr, unsigned int filterLen, unsigned char \*filterData, unsigned char readLock,unsigned char bank,unsigned int addr, unsigned char lockRange,unsigned char \*uMaskData);
```

**Parameters:**

uAccessPwd[in] : Tag access password: 4Bytes, high byte first

filterBank [in] : Filtered data area, 1 -EPC, 2 -TID, 3 -User area

filter A ddr[in] : filter tag data length, unit - bit

filterLen [in] : Length of filtered data, unit - bit

filterData[in] : Filtered data

readLock[in] : bit 0 is 1 for Read, 1 for permanent lock, other bits reserved

bank[in] : locked data area, 1 -EPC, 2 -TID, 3 -User area

addr[in] : The starting address of the lock, in units of 16 blocks

lock Range [in] : locked block range, unit is 1 6 blocks

uMaskData [ in] : Block mask data, high bit first, two bytes, 16 bits corresponding to 16 blocks selected or not

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFDeactivate`

Interface Description: Activate or deactivate EM 4124 tag

```c
int UHFDeactivate ( unsigned int cmd, unsigned char \* uAccessPwd, unsigned char filterBank, unsigned int filterAddr, unsigned int filterLen, unsigned char \*filterData);
```

**Parameters:**

cmd[in]: ? ?

uAccessPwd[in] : Tag access password: 4Bytes, high byte first

filterBank [in] : Filtered data area, 1 -EPC, 2 -TID, 3 -User area

filter A ddr[in] : filter tag data length, unit - bit

filterLen [in] : Length of filtered data, unit - bit

filterData[in] : Filtered data

Return: 0 - success, otherwise refer to [the error code definition for failure](#error-code-definition)


### `UHFStartLogging`

Interface Description: Start reading temperature tags

```c
int UHFStartLogging (unsigned char mask\_bank, unsigned short mask\_addr, unsigned short mask\_len, unsigned char \*mask\_data, float min\_temp, float max\_temp, unsigned short work\_delay, unsigned short work\_interval);
```

**Parameters:**

mask\_bank [ in] : Mask data area, 1-EPC , 2-TID, 3-User

mask\_addr [ in] : mask address, unit - bit

mask\_len [ in] ：mask length, unit - bit

mask\_data [ in] ：Mask data

min\_temp [ in] : minimum limit temperature

max\_temp [ in] : Maximum limit temperature

work\_time [ in] : Continuous working time at the start of each cycle, in milliseconds

work\_interval [ in] : The duration of each work cycle, in milliseconds

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFStopLogging`

Interface Description: Stop reading temperature tags

```c
int UHFStopLogging ( unsigned char mask\_bank, unsigned short mask\_addr, unsigned short mask\_len, unsigned char \*mask\_data, unsigned long password);
```

**Parameters:**

mask\_bank [ in] : Mask data area, 1-EPC , 2-TID, 3-User

mask\_addr [ in] : mask address, unit - bit

mask\_len [ in] ：mask length, unit - bit

mask\_data [ in] ：Mask data

password [ in] : access password, 3 2 bits

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFCheckOpMode`

Interface Description: Read the temperature of the current temperature tag

```c
int UHFCheckOpMode ( unsigned char mask\_bank, unsigned short mask\_addr, unsigned short mask\_len, unsigned char \*mask\_data);
```

**Parameters:**

mask\_bank [ in] : Mask data area, 1-EPC , 2-TID, 3-User

mask\_addr [ in] : mask address, unit - bit

mask\_len [ in] ：mask length, unit - bit

mask\_data [ in] ：Mask data

Return: If it is greater than 0, it is the label temperature. For other failures, refer to [the definition of error codes.](#error-code-definition)


### `UHFSetProtocolType`

Interface Description: Set the UHF protocol type

```c
int UHFSetProtocolType( unsigned char type);
```

**Parameters:**

type [in] : protocol type, 0-ISO 18000 - 6 C, 1-GB/T 29768 national standard protocol, 2-GJB 7377.1

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFGetProtocolType`

Interface Description: Get the protocol type

```c
int UHFGetProtocolType ( unsigned char \*type);
```

**Parameters:**

type [ out ] ：1Byte, protocol type, 0-ISO 18000-6 C protocol, 1-GB/T 29768 national standard protocol, 2-GJB 7377.1 national military standard protocol

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHFDwell`

Interface description: UHF tag DWELL

```c
int UHFDwell ( unsigned int dwell, unsigned int count);
```

**Parameters:**

dwell: DWELL mode

count: number of times

Return: 0 - success, otherwise refer to [the error code definition](#error-code-definition)


### `UHF_GetIdleMs`

the time that all connections are idle

```c
unsigned long UHF\_GetIdleMs();
```

Parameters: None

Return: idle time, in milliseconds


### `UHF_GetIdleMsById`

Interface Description: Get the time that the specified link is in the idle state continuously

```c
unsigned long UHF\_GetIdleMsById( int id);
```

parameter :

id[in]: ID of the link

Return: idle time, in milliseconds

## Upgrading Equipment


### `UHFJump2Boot`

Interface Description: Enter the bootloader and prepare to upgrade the firmware

```c
int UHFJump2Boot( unsigned char flag);
```

**Parameters:**

flag[ in]:

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFStartUpd`

Interface Description: Start Upgrading

```c
int UHFStartUpd();
```

Parameters: None

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHF Updating`

Interface Description: Import firmware data, fixed length of 64 Bytes

```c
int UHFUpdating( unsigned char \*buf);
```

**Parameters:**

buf [in] : imported data pointer address, fixed 6 4 bytes

**Return:** 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHF_ Upgrade`

Interface Description: Import firmware data, fixed length of 64 Bytes

```c
int UHF\_Upgrade( const unsigned char \*buf, unsigned short length);
```

**Parameters:**

buf [in] : imported data pointer address

length [in] : length of the imported data

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `UHFStopUpdate`

Interface Description: Stop downloading firmware

```c
int UHFStopUpdate();
```

Parameters: None

Returns: None

## High frequency card interface


### `HFGetVer`

Interface Description: Get the version of the high-frequency module

```c
int HFGetVer( char \*pcVer, unsigned char \*pcVerLen);
```

**Parameters:**

pcVer[out] : version number, string

pcVerLen[out] : Version number character length, unit-Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFResetModule`

Interface Description: Reset high frequency module

```c
int HFResetModule();
```

Parameters: None

Returns: None


### `HFBuzzerWork`

Interface Description: Turn on the high-frequency module buzzer

```c
int HFBuzzerWork( int ms);
```

**Parameters:** ms[in] : continuous working time, unit - milliseconds

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFSetVolume`

Interface Description: Set the volume of the high-frequency module

```c
int HFSetVolume( int vol);
```

**Parameters:**

vol [in] : volume, 0~ 4095 , the larger the value, the louder the sound

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFReadReg`

Interface Description: Read the high-frequency module register status

```c
int HFReadReg( unsigned char reg\_addr, unsigned char \*val);
```

**Parameters:**

reg\_addr[in] ：Register address

val [out] : Returned register value, 1 Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFTurnOnRF`

Interface Description: Enable the high-frequency card reader antenna, which is enabled by default

```c
int HFTurnOnRF( void );
```

Parameters: None

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFTurnOffRF`

Interface Description: Turn off the high frequency antenna

```c
int HFTurnOffRF( void );
```

Parameters: None

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFRequestTypeA`

Interface description: card search, applicable to 1 4443 A protocol

```c
int HFRequestTypeA( int cMode, unsigned char \*pcCardType);
```

**Parameters:**

cMode [in] : 0x 26 - find cards in idle state, 0x 52 - find all sensed cards

pcCardType[out] : Card type, 2 Bytes

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFAnticollTypeA`

Interface Description: Anticoll 14443 A card

```c
int HFAnticollTypeA( unsigned char \*pcSnr, unsigned char \*pcSnrLen);
```

**Parameters:**

pcS nr [ out] : Unique serial number of the card

pcSnrLen[out] : 1 Byte, pcSnr length, unit-Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFSelectTypeA`

Interface Description: Select 1 4443 A card

```c
int HFSelectTypeA( unsigned char \*SAK);
```

**Parameters:**

SAK: Card type after selection, 1 Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFActivateTypeA`

Interface Description: Activate 1 4443 A card

```c
int HFActivateTypeA( int cMode, unsigned char \*pcATQA);
```

**Parameters:**

cMode[in] : 0x 26 - find cards in idle state, 0x 52 - find all sensed cards

pcATQA [out] : card type (2 bytes) + uid length (1 byte) + uid (n bytes) + selection type (1 byte)

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFHaltTypeA`

Interface description: halt 14443 A card

```c
int HFHaltTypeA( void );
```

Parameters: None

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFAuthentication`

Interface Description: Verify Mifare 1 card key, such as S50, S70 card

```c
int HFAuthentication( unsigned char cMode, unsigned char cBlock, unsigned char \*pcKey);
```

**Parameters:**

cMode[in] : 0x 60 - verify the key of area A, 0x 61 - verify the key of area B

cBlock[in] : Block address, such as S50 0 ~ 63

pcKey[in] : key, 6Bytes

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFReadBlock`

1 card in blocks

```c
int HFReadBlock( unsigned char cBlock, unsigned char \*bdata);
```

**Parameters:**

cBlock: block address, such as S50 0~63

bdata : read data, 16Bytes

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFWriteBlock`

1 card in blocks

```c
int HFWriteBlock( unsigned char cBlock, unsigned char \*pcBlockData);
```

**Parameters:**

cBlock [in] ：Block address

pcBlockData [in] : data to be written into the block, 16Bytes

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFInitValue`

Interface Description: Initialize the electronic wallet

```c
int HFInitValue( unsigned char cBlock, unsigned long lValue);
```

**Parameters:**

cBlock [ in] : block address

lValue [ in] : initial value, 3 2 bits

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFReadValue`

Interface Description: Read the balance of the electronic wallet

```c
int HFReadValue( unsigned char cBlock, unsigned long \*plValue);
```

**Parameters:**

cBlock [ in] : block address

plValue [ in] : balance, 3 2 bits

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFDecValue`

Interface Description: Electronic wallet deduction

```c
int HFDecValue( unsigned char blockValue, unsigned char blockResult, unsigned long value);
```

**Parameters:**

blockValue [ in] : initial block address

blockResult [ in] : target block address, the block address where the deduction result needs to be stored

value [ in] : deduction amount, 3 2 bits

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFIncValue`

Interface Description: E-wallet recharge

```c
int HFIncValue( unsigned char blockValue, unsigned char blockResult, unsigned long value);
```

blockValue [ in] : initial block address

blockResult [ in] : target block address, the block address where the recharge result needs to be stored

value [ in] : recharge amount, 3 2 bits

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFRestore`

Interface Description: Restore the balance in the e-wallet

```c
int HFRestore( unsigned char cBlock);
```

**Parameters:**

cBlock [ in] : Wallet block address

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFTransfer`

Interface Description: Convert e-wallet

```c
int HFTransfer( unsigned char cBlock);
```

**Parameters:**

cBlock [ in] : Wallet block address

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFUlAnticoll`

Interface Description: Get Ulight tag SN

```c
int HFUlAnticoll( unsigned char \*pcSnr, unsigned char \*pcSnrLen);
```

**Parameters:**

pcSnr [ out] : SN number

pcSnrLen [ out] : SN length, unit-Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFUlWrite`

Interface Description: Write Ulight tag

```c
int HFUlWrite( unsigned char cBlock, unsigned char \*pcWriteData, unsigned char cWriteLen);
```

**Parameters:**

cBlock[in] ：block address

pcWriteData[in] : write data

cWriteLen[in] : length of the written data, unit - Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFResetTypeA`

Interface Description: Reset TypeA card

```c
int HFResetTypeA( unsigned char \*cardType, unsigned char \*pcUid, unsigned char \*cUidLen, unsigned char \*pcATR, unsigned char \*pcATRLen);
```

**Parameters:**

cardType[out] : card type, 2Bytes

pcUid[out] : card uid

cUidLen[out] : uid length, unit-Byte

pcATR[out] : reset information

pcATRLen[out] : Reset information length, unit-Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFRatsTypeA`

Interface Description: Reset the awakened 1 4443 A CPU Card

```c
int HFRatsTypeA( unsigned char \*pcATR, unsigned char \*pcATRLen);
```

**Parameters:**

pcATR[out] : reset information

pcATRLen[out] : Reset information length, unit-Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFNtagGetVersion`

Interface Description: Get NTAG version information

```c
int HFNtagGetVersion( unsigned char \*version, unsigned char \*vLen);
```

**Parameters:**

version[out] : Tag version

vLen[out] : Version information length, unit-Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFNtagAuth`

Interface Description: Verify NTAG tag key

```c
int HFNtagAuth( unsigned char \*password);
```

**Parameters:**

password[in] : tag key, 4Bytes

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFNtagRead`

Interface description: Read the sector data of the NTAG tag, read 4 sectors each time, each sector is 4 bytes

```c
int HFNtagRead( unsigned char sector, unsigned char \*pdata, unsigned char \*dataLen);
```

**Parameters:**

sector [in] : starting sector number, 0~N

pdata [out] : data to be read

dataLen [out] : length of the data to be read, in bytes

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFNtagWrite`

Interface Description: Write a sector to NTAG

```c
int HFNtagWrite( unsigned char sector, unsigned char \*pdata);
```

**Parameters:**

sector [in] : sector number, 0~N

pdata [in] : data to be written, 4 bytes

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFHaltTypeB`

Interface Description: Halt Type B card

```c
int HFHaltTypeB( void );
```

Parameters: None

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFResetTypeB`

Interface Description: Reset Type B card

```c
int HFResetTypeB( unsigned char \*pcInfo, unsigned char \*pcInfoLen);
```

**Parameters:**

pcInfo [out] : Reset information of Type B card

pcInfoLen [out] : Reset information length, unit-Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFGetUidTypeB`

Interface Description: Get the UID of the second generation Chinese resident ID card

```c
int HFGetUidTypeB( unsigned char \*pcUid, unsigned char \*cUidLen);
```

**Parameters:**

pcUid[out] : ID card physical number uid

cUidLen[out] : length of uid data, unit-Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HFCpuCommand`

Interface description: non-contact CPU card command interaction, applicable to Type A and Type B cards

```c
int HFCpuCommand( unsigned char \*pcInCos, unsigned char cInLen, unsigned char \*pcOutCos, unsigned char \*pcOutLen);
```

**Parameters:**

pcInCos[in] : command data sent

cInLen[in] : The length of the sent command data, in bytes

pcOutCos[out] : Returned result data

pcOutLen[out] : length of the returned data, in bytes

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HF15693Inventory`

Interface Description: Inventory 1 5693 card

```c
int HF15693Inventory( unsigned char cMode, unsigned char AFI, unsigned char \*pcData, unsigned char \*dataLen);
```

**Parameters:**

cMode [in] : Inventory mode, value range 0~ 3

AFI [in] ：AFI value

pcData [out] : card number

dataLen [out] : 1 Byte, length of the card number, unit-Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HF15693StayQuite`

Interface Description: Put 1 5693 card into quiescent state

```c
int HF15693StayQuite( void );
```

Parameters: None

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HF15693Read`

Interface description: read 1 5693 card

```c
int HF15693Read( unsigned char cMode, unsigned char \*pcUid, int cUidLen, int iStartBlock, int cBlockNum, unsigned char \*pData, unsigned char \*pDataLen);
```

**Parameters:**

cMode [in] : Read mode, value 0~ 10

pcUid[in] ：uid data

cUidLenp[in d: length of uid, unit-Byte

iStartBlock[in] ：block address

cBlockNum [in] : Block number

pData [out] : read data

pDataLen [out] : length of the read data, unit-Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HF15693Write`

Interface description: Write 1 5693 card

```c
int HF15693Write( unsigned char cMode, unsigned char \*pcUid, int cUidLen, int iStartBlock, int cBlockNum, unsigned char \*pwData, unsigned char wLen);
```

**Parameters:**

cMode [in] : write mode, value range 0~ 10

pcUid[in] ：uid data

cUidLenp[in d: length of uid, unit-Byte

iStartBlock[in] ：block address

cBlockNum [in] : Block number

pwData[in] : data to be written

wLen[in] : length of the written data, unit-Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HF15693LockBlock`

Interface Description: Lock 1 5693 card area

```c
int HF15693LockBlock( unsigned char cMode, unsigned char \*pcUid, unsigned char cUidLen, int iStartBlock, unsigned char cBlockNum);
```

**Parameters:**

cMode [in] : write mode, value range 0~ 10

pcUid[in] ：uid data

cUidLenp[in d: length of uid, unit-Byte

iStartBlock[in] ：block address

cBlockNum [in] : Block number

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HF15693Select`

Interface description: Select 1 5693 card and get card information

```c
int HF15693Select( unsigned char \*pcInfo, unsigned char \*pcInfoLen);
```

**Parameters:**

pcInfo[out] : card information

pcInfoLen[out] : Card information length, 1 Byte, unit - Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HF15693ResetReady`

Interface description: Reset 1 5693 card and obtain card information

```c
int HF15693ResetReady( unsigned char \*pcInfo, unsigned char \*pcInfoLen);
```

pcInfo[out] : card information

pcInfoLen[out] : Card information length, 1 Byte, unit - Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HF15693GetSystemInfo`

Interface description: Get 1 5693 card system information

```c
int HF15693GetSystemInfo( unsigned char cMode, unsigned char \*pcUid, unsigned char cUidLen, unsigned char \*pcInfo, unsigned char \*pcInfoLen);
```

**Parameters:**

cMode[in] : mode, value range 0~ 9

pcUid[in] ：uid data

cUidLen[in] : uid length

pcInfo[out] : card system information

pcInfoLen[out] : Card information length, 1 Byte, unit - Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HF15693WriteAFI`

Interface description: Write 1 5693 card AFI

```c
int HF15693WriteAFI( unsigned char cMode, unsigned char \*pcUid, int cUidLen, unsigned char cAFI);
```

**Parameters:**

cMode[in] : mode, value range 0~ 9

pcUid[in] ：uid data

cUidLen[in] : uid length

cAFI[ in ] ：AFI value

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HF15693LockAFI`

Interface Description: Lock 1 5693 AFI

```c
int HF15693LockAFI( unsigned char cMode, unsigned char \*pcUid, unsigned char cUidLen);
```

**Parameters:**

cMode[in] : mode, value range 0~ 9

pcUid[in] ：uid data

cUidLen[in] : uid length

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HF15693WriteDsfid`

Interface description: Write 15693 card DSFID

```c
int HF15693WriteDsfid( unsigned char cMode, unsigned char \*pcUid, unsigned char cUidLen, unsigned char cDSFID);
```

**Parameters:**

cMode[in] : mode, value range 0~ 9

pcUid[in] ：uid data

cUidLen[in] : uid length

cDSFID[in] ：DSFID value

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HF15693LockDSFID`

Interface Description: Lock the value of DSFID

```c
int HF15693LockDSFID( unsigned char cMode, unsigned char \*pcUid, unsigned char cUidLen);
```

**Parameters:**

cMode[in] : mode, value range 0~ 9

pcUid[in] ：uid data

cUidLen[in] : uid length

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HF15693GetMultipleBlock`

Interface description: read data of multiple blocks of 1 5693 card

```c
int HF15693GetMultipleBlock(unsigned char cMode, unsigned char \*pcUid, unsigned char cUidLen, int iStartBlock, unsigned char cBlockNum, unsigned char \*pcData, unsigned char \*pcDataLen);
```

**Parameters:**

cMode[in]：模式，取值0~9

pcUid[in]：uid数据

cUidLen[in] : uid length

iStartBlock[in] : The starting block address of the read data

cBlockNum[in] : The number of consecutive read blocks

pcData[out] : the data read

pcDataLen[out] : 1 Byte, length of the returned data, unit - Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `HF15693TransferCmd`

Interface description: Use command interaction for 1 5693 card

```c
int HF15693TransferCmd( unsigned char \*pcInCmd, unsigned char c In Len, unsigned char \*pcOutCmd, unsigned char \*pcOutLen);
```

**Parameters:**

pcInCmd[in] : Send command

c In Len[in] ：The length of the sent command

pcOutCmd[out] : receive command

pcOutLen[out] : Receive command length, 1 Byte, unit - Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)

## Contact IC card interface


### `SmartCardInit`

Interface Description: Initialize the card slot, used for contact CPU card or PSAM card, called before using the reset card

```c
int SmartCardInit( unsigned char cSlotNum);
```

**Parameters:**

cSlotNum[in] : Card slot number, such as R 1 0-contact CPU card, 1-PSAM card

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `SmartCardFree`

Interface Description: Release the card slot, called after use

```c
int SmartCardFree( unsigned char cSlotNum);
```

**Parameters:**

cSlotNum[in] : Card slot number, such as R 1 0-contact CPU card, 1-PSAM card

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `SmartCardReset`

Interface Description: Reset card

```c
int SmartCardReset( unsigned char cSlotNum, unsigned char \*pcATR, unsigned char \*pcATRLen);
```

cSlotNum[in] : Card slot number

pcATR[out] : reset information

pcATRLen[out] : length of reset information, 1 Byte, unit - Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)


### `SmartCardTransferCmd`

Interface Description: Contact card or PSAM card execution command

```c
int SmartCardTransferCmd( unsigned char cSlotNum, unsigned char \*pcInCmd, unsigned char c In Len, unsigned char \*pcOutCmd, unsigned char \*pcOutLen);
```

**Parameters:**

cSlotNum[in] : Card slot number

pcInCmd[in] : Send command

c In Len[in] ：The length of the sent command

pcOutCmd[out] : Return command

pcOutLen[out] : Returns the length of the command, 1 Byte, unit - Byte

Return: 0 - success, other failures refer to [the error code definition](#error-code-definition)

## Tools and Methods


### `SetLogLevel`

Interface Description: Set the debug information output level, no output by default

```c
void SetLogLevel( int level);
```

**Parameters:**

level [in] ：output level, 0 - no output, 1 - output fatal log, 2 - output error log, 3 - output basic log, 4 - output detailed log, the higher the level, the more detailed the output, the default is 0, no output

Returns: None


### `SaveLogFile`

Interface Description: Save the log file, the file name is named after the date and time

```c
void SaveLogFile( int save);
```

**Parameters:**

save [in] ：save tag

Returns: None


### `AESHandle`

Interface Description: AES encryption

```c
int AESHandle( unsigned char isEnc, unsigned char \*key, unsigned short keylen, unsigned char \*buf, unsigned long inLen);
```

**Parameters:**

isEnc[in] : 0-decryption, 1-encryption

key[in] : key, should be 1 6 /2 4 /3 2 Bytes

keylen[in] : key length, should be 1 6 /2 4 /3 2 , unit-Byte

buf[in-out] : data to be processed

inLen[in] : length of buffer , must be 1 6 \* N, where N is a natural number greater than 0, in bytes

Return: The length of the encrypted and decrypted data. If it is less than or equal to 0, an error occurs.

## Error Code Definition

|  |  |  |
| --- | --- | --- |
| Return Value | name | definition |
| 0 | ERR\_SUCCESS | success |
| 1 | ERR\_FAILURE | fail |
| 2 | ERR\_CONNECT\_FAILURE | Connection failed |
| 3 | ERR\_OPEN\_PORT\_FAILURE | Failed to open port |
| 4 | ERR\_OPEN\_PORT\_INVALID | Invalid port |
| 5 | ERR\_CONFIG\_PORT\_ERROR | Error in configuring port |
| 6 | ERR\_OPEN\_USB\_FAILURE | Failed to open USB device |
| 7 | ERR\_NOT\_CREATE\_SOCKET | Failed to create a socket connection |
| 2 51 | ERR\_RECV\_PACK | The received data packet format is incorrect. |
| 2 52 | ERR\_SEND\_FAIL | Failed to send data |
| 2 53 | ERR\_RECV\_FAIL | Failed to receive data |
| 2 54 | ERR\_RECV\_NODATA | Receive data is empty |
| 2 55 | ERR\_OPERA\_FAIL | Failed to perform read or write operations |
| - 1 | ERR\_ COMMON\_ FAILURE | General error return |
| - 2 | ERR\_PARAM\_ERROR | Incorrect parameters |
| - 3 | ERR\_15693\_GET\_INFO​ | to obtain 1 5693 card information |
| - 4 | ERR\_ INVALID\_RETURN | The returned data format is incorrect |

## Quick Development Reference Code

```C#
public class Test

{

private bool isRuning = false;

public void main()

{

//Step 1: connect to UR4

//Connect to UR4 via network

int result = TCPConnect(new StringBuilder("192.168.99.202"), 8888);

if (result != 0)

{

//connect fail

return;

}

/\*

//Connect to UR4 via serial port.

result = ComOpen(1);//COM1

//Disconnect --> ClosePort();

if (result != 0)

{

//connect fail

return;

}

//Connect to R3 via USB.

result = UsbOpen();

//Disconnect --> UsbClose();

if (result != 0)

{

//connect fail

return;

}

\*/

//connect success

UHFAPI.SetDisconnectCallback(OnDisconnect);

//Step 2: set parameters

byte save = 1;

if (UHFSetPower(save, 30) == 0)

{

//success

}

//........

//........

//Step 3: Start Inventory

if (UHFInventory() == 0)

{

isRuning = false;

new Thread(new ThreadStart(delegate { ReadEPC(); })).Start();

//success

}

//........

//Stop Inventory

if (UHFStopGet() == 0)

{

//success

isRuning = false;

}

//Step 4: Disconnect

TCPDisconnect();

}

/// <summary>

/// USB

/// </summary>

/// <returns></returns>

[DllImport("UHFAPI.dll", CallingConvention = CallingConvention.Cdecl)]

private extern static int UsbOpen();

[DllImport("UHFAPI.dll", CallingConvention = CallingConvention.Cdecl)]

private extern static void UsbClose();

/// <summary>

/// TCP/IP

/// </summary>

/// <param name="ip"></param>

/// <param name="hostport"></param>

/// <returns></returns>

[DllImport("UHFAPI.dll", CallingConvention = CallingConvention.Cdecl)]

private extern static int TCPConnect(StringBuilder ip, uint hostport);

[DllImport("UHFAPI.dll", CallingConvention = CallingConvention.Cdecl)]

private extern static void TCPDisconnect();

/// <summary>

/// serial port

/// </summary>

/// <param name="port"></param>

/// <returns></returns>

[DllImport("UHFAPI.dll", CallingConvention = CallingConvention.Cdecl)]

private extern static int ComOpen(int comName);

[DllImport("UHFAPI.dll", CallingConvention = CallingConvention.Cdecl)]

private extern static void ClosePort();

/// <summary>

/// disconnect callback

/// </summary>

/// <param name="type"></param>

[UnmanagedFunctionPointerAttribute(CallingConvention.Cdecl)]

public delegate void OnDisconnectCallback(int type);

[DllImport("UHFAPI.dll", EntryPoint = "SetDisconnectCallback", CallingConvention = CallingConvention.Cdecl)]

public extern static int SetDisconnectCallback(OnDisconnectCallback disconnectCallback);

/// <summary>

/// set power

/// </summary>

/// <param name="save">1:save</param>

/// <param name="uPower">1-30</param>

/// <returns></returns>

[DllImport("UHFAPI.dll", CallingConvention = CallingConvention.Cdecl)]

private static extern int UHFSetPower(byte save, byte uPower);

/// <summary>

///Start Inventory

/// </summary>

/// <returns></returns>

[DllImport("UHFAPI.dll", CallingConvention = CallingConvention.Cdecl)]

private static extern int UHFInventory();

[DllImport("UHFAPI.dll", CallingConvention = CallingConvention.Cdecl)]

private static extern int UHFStopGet();

/\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*

\* if(epcMode)

\* {

\* data = 1byte PcAndEPC len + PcAndEPC data + 1byte TID len + 2byte Rssi +1byte ANT

\* }

\* else if(epcAndTidMode)

\* {

\* data = 1byte PcAndEPC len + PcAndEPC data + 1byte TID len + 12bytes Tid data + 2byte Rssi +1byte ANT

\* }

\* else if(epcAndTidUser)

\* {

\* data = 1byte PcAndEPC len + PcAndEPC data + 1byte TIDAndUser len + 12bytes Tid data+ UserData + 2byte Rssi +1byte ANT

\* }

\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*/

[DllImport("UHFAPI.dll", CallingConvention = CallingConvention.Cdecl)]

private static extern int UHF\_GetReceived\_EX(ref int uLenUii, byte[] data);

public class UHFTAGInfo

{

public string Pc { get; set; }

public string Epc { get; set; }

public string Tid { get; set; }

public string User { get; set; }

public string Ant { get; set; }

public string Rssi { get; set; }

public string Sensor { get; set; }

}

/// <summary>

/// Get the label data of the buffer

/// Get tag data from buffer

///

/// {@link #StartInventory() }After starting the tag identification, the child thread calls this function in a loop to continuously obtain the tag information of the buffer, returning a piece of tag data each time

/// {@link #startInventoryTag() } After tag reading has been enabled, call this function in sub threads to get data information continously, return one tag information for each time.<br>

/// </summary>

/// <returns></returns>

public UHFTAGInfo ReadTagFromBuffer()

{

int uLen = 0;

byte[] bufData = new byte[256];

if (UHF\_GetReceived\_EX(ref uLen,bufData)==0)

{

string epc\_data = string.Empty;

string uii\_data = string.Empty;//uii

string tid\_data = string.Empty; //tid

string rssi\_data = string.Empty;

string ant\_data = string.Empty;

string user\_data = string.Empty;

int uii\_len = bufData[0];//uii

int tid\_leng = bufData[uii\_len + 1];//tid

int tid\_idex = uii\_len + 2;//tid

int rssi\_index = 1 + uii\_len + 1 + tid\_leng;

int ant\_index = rssi\_index + 2;

string strData = BitConverter.ToString(bufData, 0, uLen).Replace("-", "");

epc\_data = strData.Substring(6, uii\_len \* 2 - 4); //Epc

if (time\_long > 12)

{

time\_data = strData.Substring(time\_idex \* 2, 24); //Time

user\_data = strData.Substring(tid\_idex \* 2 + 24, (tid\_leng - 12) \* 2); //Time

}

otherwise

{

time\_data = strData.Substring(time\_idex \* 2, time\_leng \* 2); //Time

if (time\_data.Length < 8)

{

tid\_data = "";

}

}

string temp = strData.Substring(rssi\_index \* 2, 4);

int rssiTemp = Convert.ToInt32(temp, 16) - 65535;

rssi\_data = ((float)rssiTemp / 10.0).ToString();// RSSI = (0xFED6 -65535)/10

if (!rssi\_data.Contains("."))

{

rssi\_data = rssi\_data + ".0";

}

ant\_data = Convert.ToInt32((strData.Substring(ant\_index \* 2, 2)), 16).ToString();

UHFTAGInfo info = new UHFTAGInfo();

info.Epc = epc\_data;

info.Tid = tid\_data;

info.Rssi = rssi\_data;

info.Ant = ant\_data;

info.User = user\_data;

return info;

}

else

{

return null;

}

}

private void OnDisconnect(int id)

{

System.Console.WriteLine("OnDisconnect");

}

private void ReadEPC()

{

while (isRuning)

{

UHFTAGInfo info = ReadTagFromBuffer();

if (info != null)

{

/\*

info.Epc;

info.Tid;

info.User;

info.Ant;

info.Rssi;

\*/

}

else

{

Thread.Sleep(10);

}

}

}

}
```