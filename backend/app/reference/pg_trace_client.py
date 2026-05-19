import csv
import socket
import os
import argparse
import sys
import time
import json

def json_writer(trace):
    print(json.dumps(trace, indent=4, sort_keys=False))
    
def setup_csv_writer():
    fieldnames = [
        'queryid',
        'dbid',
        'userid',
        'tuplescount',
        'start_time',
        'end_time',
        'total_time',
        'startup_time',
        'sys_time',
        'user_time',
        'rows',
        'shared_blks_hit',
        'shared_blks_read',
        'shared_blks_written',
        'shared_blks_dirtied',
        'local_blks_hit',
        'local_blks_read',
        'local_blks_written',
        'local_blks_dirtied',
        'blk_read_time',
        'blk_write_time',
        'temp_blk_read_time',
        'temp_blk_write_time',
        'wal_records',
        'wal_fpi',
        'wal_bytes',
        'jit_functions',
        'jit_generation_time',
        'jit_optimization_time',
        'jit_inlining_time',
        'jit_emission_time',
        'query',
        'plan',
    ]
    writer = csv.DictWriter(sys.stdout,
                            delimiter=';',
                            fieldnames=fieldnames)
    writer.writeheader()

    def csv_writer(trace):
        writer.writerow(trace)

    global output
    output = csv_writer
    
output = json_writer

def get_unix_socket():
    parser = argparse.ArgumentParser()
    parser.add_argument('--unix-socket', default='/tmp/pg_trace.sock', type=str)
    parser.add_argument('--format', default='json', choices=['json', 'csv'], type=str)
    values = parser.parse_args()
    if values.format == 'csv':
        setup_csv_writer()

    return values.unix_socket

def connect_to_socket(path: str) -> socket.socket:
    while True:
        if not os.path.exists(path):
            time.sleep(1)
            continue

        sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        try:
            sock.connect(path)
            sock.settimeout(5)
            return sock
        except (FileNotFoundError, ConnectionRefusedError):
            sock.close()
            time.sleep(2)

def show_message(bufs: list[bytes]):
    if len(bufs) == 0:
        return

    try:
        message = b''.join(bufs).decode()
    except UnicodeDecodeError:
        return

    try:
        trace = json.loads(message)
    except json.JSONDecodeError:
        return

    output(trace)

def read_traces(sock: socket.socket, path: str):
    while True:
        try:
            buf = sock.recv(4)
            if len(buf) != 4:
                return
            left_len = int.from_bytes(buf, byteorder='little')
            bufs = []
            while 0 < left_len:
                buf = sock.recv(left_len)
                if len(buf) == 0:
                    return
                bufs.append(buf)
                left_len -= len(buf)
            show_message(bufs)
        except TimeoutError:
            if not os.path.exists(path):
                return

def main():
    sock_path = get_unix_socket()
    while True:
        sock = connect_to_socket(sock_path)
        try:
            read_traces(sock, sock_path)
        except ConnectionResetError:
            pass
        finally:
            sock.close()

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
